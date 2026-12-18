import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import {
  compositionSchema,
  forComposition,
  matches,
} from "../internal/composition.ts"
import { contractValues } from "../internal/contract-values.ts"
import { descendants } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"

const checkValue = (
  context: Context,
  icon: UiElement,
  prop: string,
  allowed: ReadonlyArray<string | number> | undefined
): void => {
  const node = icon.props.get(prop)
  if (node === undefined || allowed === undefined) {
    return
  }
  const { known } = contractValues(context, node, "variant")
  for (const value of known) {
    if (!allowed.some((item) => String(item) === value)) {
      context.report({
        node,
        messageId: "value",
        data: { prop, allowed: allowed.join(", ") },
      })
      return
    }
  }
}

const checkProps = (
  context: Context,
  icon: UiElement,
  allowed: ReadonlyArray<string> | undefined
): void => {
  if (allowed === undefined) {
    return
  }
  for (const [prop, node] of icon.props) {
    if (prop !== "size" && prop !== "slot" && !allowed.includes(prop)) {
      context.report({ node, messageId: "prop", data: { prop } })
    }
  }
}

export const iconIdentity: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require approved icon sources, sizes, slots and props in configured icon slots.",
    },
    schema: compositionSchema,
    messages: {
      source: "Replace `{{name}}` with an icon from {{sources}}.",
      value: "Set the icon's `{{prop}}` to one of {{allowed}}.",
      prop: "Remove the unsupported icon prop `{{prop}}`.",
    },
  },
  createOnce(context) {
    return forComposition(context, (element, contract) => {
      const policy = contract?.icon
      if (policy === undefined || element.opaque) {
        return
      }
      for (const icon of descendants(element)) {
        if (
          icon.parent !== element ||
          (icon.from === undefined && icon.tag !== "svg") ||
          policy.companions?.some((part) => matches(icon, part)) === true
        ) {
          continue
        }
        if (icon.from === undefined || !policy.sources.includes(icon.from)) {
          context.report({
            node: icon.node,
            messageId: "source",
            data: { name: icon.tag, sources: policy.sources.join(", ") },
          })
          continue
        }
        if (icon.opaque) {
          continue
        }
        checkValue(context, icon, "size", policy.sizes)
        checkValue(context, icon, "slot", policy.slots)
        checkProps(context, icon, policy.props)
      }
    })
  },
})
