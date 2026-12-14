import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { childValue, propText } from "../internal/composition.ts"
import {
  interaction,
  interactionSchema,
  knownClasses,
} from "../internal/interaction.ts"

export const labelSelection: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Keep labels on configured controls from being selected accidentally.",
    },
    schema: interactionSchema,
    messages: {
      disableLabelSelection:
        "Use `select-none` for this control label. Keep copyable content outside it.",
    },
  },
  createOnce(context) {
    return interaction(
      context,
      "disableLabelSelection",
      (element, contract, report) => {
        if (
          contract?.disableLabelSelection !== true ||
          !knownClasses(context, element) ||
          element.props.has("contentEditable") ||
          element.props.has("contenteditable")
        ) {
          return
        }
        const label = propText(context, element, "label")
        const hasText = element.children.some((child) => {
          const value = childValue(context, child)
          const text =
            value.type === "JSXText" ? value.value : staticString(value)
          return text !== undefined && text.trim() !== ""
        })
        if (!hasText && (label?.trim() ?? "") === "") {
          return
        }
        const selection = element.classes.find(
          ({ base, variants }) => variants === "" && base.startsWith("select-")
        )
        if (selection?.base !== "select-none") {
          report({
            node: selection?.node ?? element.node,
            messageId: "disableLabelSelection",
          })
        }
      }
    )
  },
})
