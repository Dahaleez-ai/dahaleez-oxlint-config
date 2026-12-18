import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { calleeName } from "../../../lib/ast.ts"
import { stringListOption } from "../../../lib/options.ts"
import { htmlTag } from "../../../lib/ui.ts"
import { intrinsicTag } from "../../react/internal/jsx.ts"
import { CLASS_ATTRIBUTE } from "../../tailwind/internal/classes.ts"
import { componentSchema } from "../internal/components.ts"
import type { ComponentContract } from "../internal/components.ts"
import { matches } from "../internal/composition.ts"
import { contractProps } from "../internal/contract-props.ts"
import { forElements } from "../internal/elements.ts"
import { interactionContracts } from "../internal/interaction.ts"
import { readableClass } from "../internal/readable-class.ts"

const componentCall = (
  call: ESTree.CallExpression,
  from: string,
  tag: string
): boolean => {
  if (from === "effect/ui/kit" || from.startsWith("effect/ui/kit/")) {
    return true
  }
  const [first] = call.arguments
  return (
    first?.type === "Identifier" &&
    first.name === "h" &&
    /^[A-Z]/u.test(tag === "default" ? (calleeName(call) ?? "") : tag)
  )
}

export const requireReadableClasses: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require readable class values and statically known component props.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          components: { type: "array", items: componentSchema },
          allowComponentSpreads: { type: "boolean" },
          allowHelpers: {
            type: "array",
            items: { type: "string", minLength: 1 },
          },
          allowPassthrough: {
            type: "array",
            items: { type: "string", minLength: 1 },
          },
        },
      },
    ],
    messages: {
      opaque:
        "Use complete class strings, a finite map of classes or a forwarded className for `{{prop}}`.",
      spread:
        "Pass explicit component props or spread a statically known object so its classes can be checked.",
    },
  },
  createOnce(context) {
    let contracts: ReadonlyArray<ComponentContract> = []
    let allowSpreads = false
    let helpers: ReadonlySet<string> = new Set()
    let passthrough: ReadonlySet<string> = new Set()
    const reported = new WeakSet<ESTree.Node>()
    const check = (
      prop: string,
      value: ESTree.Node | null,
      node: ESTree.Node
    ): void => {
      if (
        value !== null &&
        CLASS_ATTRIBUTE.test(prop) &&
        !reported.has(node) &&
        !readableClass(context, value, helpers, passthrough)
      ) {
        reported.add(node)
        context.report({ node, messageId: "opaque", data: { prop } })
      }
    }
    const props = (
      node:
        | ESTree.JSXOpeningElement
        | ESTree.CallExpression
        | ESTree.MemberExpression,
      component: boolean,
      contract?: ComponentContract
    ): void => {
      const inputs = contractProps(
        context,
        node,
        (spread) => {
          if (component && !allowSpreads && !reported.has(spread)) {
            reported.add(spread)
            context.report({ node: spread, messageId: "spread" })
          }
        },
        contract
      )
      // why: The component contract already reports each forbidden class prop.
      if (
        contract !== undefined &&
        contract.allowRestyling !== true &&
        contract.allowClassGroups === undefined &&
        contract.allowUtilities === undefined
      ) {
        return
      }
      for (const input of inputs) {
        check(input.name, input.value, input.node)
      }
    }
    const visitor = forElements(context, (element) => {
      const contract = contracts.find((item) => matches(element, item))
      if (contract?.strict !== undefined) {
        return
      }
      const { node } = element
      if (node.type === "JSXElement") {
        props(
          node.openingElement,
          intrinsicTag(node.openingElement) === undefined,
          contract
        )
        return
      }
      if (node.type !== "CallExpression" || element.from === undefined) {
        return
      }
      let root = node
      while (
        root.callee.type === "MemberExpression" &&
        root.callee.object.type === "CallExpression"
      ) {
        root = root.callee.object
      }
      if (
        contract !== undefined ||
        componentCall(root, element.from, element.tag)
      ) {
        props(root, true, contract)
      }
    })
    return {
      ...visitor,
      MemberExpression(node) {
        visitor.MemberExpression?.(node)
        const tag = htmlTag(context, node)
        if (tag === undefined) {
          return
        }
        const parent = node.parent
        if (
          tag === "el" &&
          parent.type === "CallExpression" &&
          parent.callee === node
        ) {
          props(parent, false)
        } else if (
          parent.type === "MemberExpression" &&
          parent.object === node
        ) {
          props(node, false)
        }
      },
      before() {
        contracts = interactionContracts(context)
        const [options] = context.options
        allowSpreads =
          typeof options === "object" &&
          options !== null &&
          !Array.isArray(options) &&
          options["allowComponentSpreads"] === true
        helpers = new Set(stringListOption(context, "allowHelpers"))
        passthrough = new Set(stringListOption(context, "allowPassthrough"))
        return visitor.before?.() !== false
      },
    }
  },
})
