import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { exposure } from "../internal/a11y-visibility.ts"
import { nativeTag } from "../internal/composition-view.ts"
import { propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"

export const ariaLabelNeedsRole: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a nameable role for labels on generic div and span elements.",
    },
    schema: [],
    messages: {
      role: "Move this label to the element it names or give the {{tag}} an appropriate role that supports naming.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      if (
        !nativeTag(element) ||
        (element.tag !== "div" && element.tag !== "span") ||
        element.props.has("contentEditable") ||
        element.props.has("contenteditable") ||
        (element.props.has("role") &&
          propText(context, element, "role")?.trim() !== "")
      ) {
        return
      }
      for (const key of ["aria-label", "aria-labelledby"]) {
        const node = element.props.get(key)
        if (
          node !== undefined &&
          (propText(context, element, key)?.trim() ?? "") !== "" &&
          exposure(context, element) === "visible"
        ) {
          context.report({
            node,
            messageId: "role",
            data: { tag: element.tag },
          })
          return
        }
      }
    })
  },
})
