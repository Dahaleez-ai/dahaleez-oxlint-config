import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"
import { builderValues } from "../../../lib/ui.ts"
import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { isClassBuilderCall } from "../../tailwind/internal/classes.ts"
import { contractValue } from "../internal/contract-values.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"
import { incomplete } from "../internal/token-kinds.ts"
import type { Utility } from "../internal/utilities.ts"

const canDisable = (context: Context, element: UiElement): boolean => {
  const prop = element.props.get("disabled")
  if (prop === undefined) {
    return false
  }
  const value = contractValue(context, prop)
  return value.type === "Literal"
    ? Boolean(value.value) || value.value === ""
    : !isGlobalNamed(context, value, "undefined")
}

const unconditional = (context: Context, input: ESTree.Node): boolean => {
  const node = contractValue(context, input)
  return (
    staticString(node) !== undefined ||
    (node.type === "CallExpression" &&
      isClassBuilderCall(context, node) &&
      node.arguments.every(
        (arg) => staticString(contractValue(context, arg)) !== undefined
      ))
  )
}

const staticClasses = (context: Context, element: UiElement): boolean => {
  const input = element.props.get("className") ?? element.props.get("class")
  if (input === undefined || !unconditional(context, input)) {
    return false
  }
  // why: The props map keeps the last argument, but every .class() argument contributes.
  let current = element.node
  while (
    current.type === "CallExpression" &&
    current.callee.type === "MemberExpression"
  ) {
    if (
      builderValues(context, current, "class").some(
        (value) => !unconditional(context, value)
      )
    ) {
      return false
    }
    current = current.callee.object
  }
  return true
}

const press = ({ node, token, base, variants }: Utility): boolean => {
  if (
    !/^(?:(?:sm|md|lg|xl|2xl|motion-safe|hover|focus|active):)*$/u.test(
      variants
    ) ||
    !variants.split(":").includes("active") ||
    incomplete(node, token)
  ) {
    return false
  }
  const percent = /^scale-(\d+)$/u.exec(base)?.[1]
  if (percent !== undefined) {
    return Number(percent) !== 100
  }
  const factor = /^scale-\[(\d*\.?\d+)(%?)\]$/u.exec(base)
  return factor !== null && Number(factor[1]) !== (factor[2] === "%" ? 100 : 1)
}

export const noPressWhenDisabled: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Guard press scaling on native controls that can be disabled.",
    },
    schema: [],
    messages: {
      press:
        "Gate `{{token}}` with `enabled:` so a disabled control cannot show press feedback.",
    },
  },
  createOnce(context) {
    const elements = forElements(context, (element) => {
      const { classes, props, tag } = element
      if (
        element.opaque ||
        element.from !== undefined ||
        (tag !== "button" && tag !== "input") ||
        props.has("style") ||
        !canDisable(context, element)
      ) {
        return
      }
      if (
        !staticClasses(context, element) ||
        classes.some(
          ({ base, variants }) =>
            base === "pointer-events-none" ||
            (variants.split(":").includes("disabled") &&
              base.startsWith("scale-"))
        )
      ) {
        return
      }
      const item = classes.find((candidate) => press(candidate))
      if (item !== undefined) {
        context.report({
          node: item.node,
          messageId: "press",
          data: { token: item.token },
        })
      }
    })
    return {
      ...elements,
      before: () =>
        context.sourceCode.text.includes("active:") ||
        mayImportClasses(context),
    }
  },
})
