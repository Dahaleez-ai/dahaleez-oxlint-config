import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { enabled, exposure, flag } from "../internal/a11y-visibility.ts"
import { nativeTag } from "../internal/composition-view.ts"
import { propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"

const hasAutocomplete = ({ props }: UiElement): boolean =>
  props.has("autoComplete") || props.has("autocomplete")

const editable = (context: Context, element: UiElement): boolean => {
  if (
    hasAutocomplete(element) ||
    element.props.has("form") ||
    flag(context, element, "readOnly") !== false ||
    flag(context, element, "readonly") !== false ||
    !enabled(context, element)
  ) {
    return false
  }
  for (
    let parent = element.parent;
    parent !== undefined;
    parent = parent.parent
  ) {
    if (parent.tag === "form") {
      return !hasAutocomplete(parent)
    }
  }
  return true
}

/** A recipient address, search field or shared secret may have the same input type. */
const purpose = (context: Context, element: UiElement): string | undefined => {
  const key = element.props.has("name") ? "name" : "id"
  const name = propText(context, element, key)
    ?.toLowerCase()
    .replaceAll(/[-_]/gu, "")
  if (name === undefined) {
    return undefined
  }
  switch (propText(context, element, "type")?.toLowerCase()) {
    case "email":
      return /^(?:user)?email(?:address)?$/u.test(name) ? "email" : undefined
    case "tel":
      return /^(?:tel|telephone|mobile|phone)(?:number)?$/u.test(name)
        ? "tel"
        : undefined
    case "password":
      if (/^(?:new|confirm|repeat)password$/u.test(name)) {
        return "new-password"
      }
      if (/^(?:old|current)password$/u.test(name)) {
        return "current-password"
      }
      return name === "password"
        ? "current-password or new-password"
        : undefined
    default:
      return undefined
  }
}

export const inputAutocomplete: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Declare an autocomplete purpose on identifiable email, phone and password inputs.",
    },
    schema: [],
    messages: {
      autocomplete:
        "Set autocomplete to {{purpose}} to identify this field for autofill and assistive technology.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      if (element.tag !== "input" || !nativeTag(element) || element.opaque) {
        return
      }
      const hint = purpose(context, element)
      if (
        hint !== undefined &&
        editable(context, element) &&
        exposure(context, element) === "visible"
      ) {
        context.report({
          node: element.node,
          messageId: "autocomplete",
          data: { purpose: hint },
        })
      }
    })
  },
})
