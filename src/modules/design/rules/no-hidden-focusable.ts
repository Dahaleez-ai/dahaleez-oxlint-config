import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { enabled, exposure } from "../internal/a11y-visibility.ts"
import { nativeTag } from "../internal/composition-view.ts"
import { childValue, propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"

const tabbable = (context: Context, element: UiElement): boolean => {
  const { tag, props } = element
  const control = ["input", "select", "textarea", "button"].includes(tag)
  if (control && !enabled(context, element)) {
    return false
  }
  if (tag === "input" && props.has("type")) {
    const type = propText(context, element, "type")?.toLowerCase()
    if (type === undefined || type === "hidden") {
      return false
    }
  }
  const tab = props.get("tabIndex") ?? props.get("tabindex")
  if (tab !== undefined) {
    const value = childValue(context, tab)
    return (
      value.type === "Literal" &&
      ((typeof value.value === "number" && value.value >= 0) ||
        (typeof value.value === "string" &&
          /^\+?\d+$/u.test(value.value.trim())))
    )
  }
  if (tag === "a" || tag === "area") {
    return propText(context, element, "href") !== undefined
  }
  return control || editable(context, element)
}

const editable = (context: Context, element: UiElement): boolean => {
  const { props } = element
  const edit = props.get("contentEditable") ?? props.get("contenteditable")
  if (edit !== undefined) {
    const value = childValue(context, edit)
    return (
      value.type === "JSXAttribute" ||
      (value.type === "Literal" &&
        (value.value === true ||
          value.value === "" ||
          value.value === "true" ||
          value.value === "plaintext-only"))
    )
  }
  return false
}

export const noHiddenFocusable: Rule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Keep keyboard focus out of aria-hidden subtrees." },
    schema: [],
    messages: {
      focus:
        "Remove aria-hidden from this control or its ancestor, or make the inactive subtree inert.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      if (
        nativeTag(element) &&
        tabbable(context, element) &&
        exposure(context, element) === "aria-hidden"
      ) {
        context.report({ node: element.node, messageId: "focus" })
      }
    })
  },
})
