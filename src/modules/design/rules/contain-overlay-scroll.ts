import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { childValue, propText } from "../internal/composition.ts"
import type { UiElement } from "../internal/elements.ts"
import {
  knownLayout,
  VERTICAL_SCROLL,
  forLayout,
} from "../internal/layout-elements.ts"
import { hasClass } from "../internal/layout.ts"

const inOverlay = (context: Context, element: UiElement): boolean => {
  let current: UiElement | undefined = element
  while (current !== undefined) {
    if (!knownLayout(context, current)) {
      return false
    }
    if (
      current.tag === "dialog" ||
      /^(?:alert)?dialog$/u.test(propText(context, current, "role") ?? "")
    ) {
      const modal = current.props.get("aria-modal")
      if (modal === undefined) {
        return true
      }
      const value = childValue(context, modal)
      return (
        value.type === "Literal" &&
        (value.value === true || value.value === "true")
      )
    }
    current = current.parent
  }
  return false
}

export const containOverlayScroll: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Contain vertical scroll chaining inside a scrollable dialog.",
    },
    schema: [],
    messages: {
      contain:
        "Add `overscroll-y-contain` or `overscroll-none` so scrolling the dialog does not move the page behind it.",
    },
  },
  createOnce(context) {
    return forLayout(context, (element) => {
      const scroll = element.classes.find((item) =>
        VERTICAL_SCROLL.test(item.base)
      )
      if (
        scroll === undefined ||
        hasClass(
          element.classes,
          /^overscroll(?:-y)?-(?:contain|none)$/u,
          scroll.variants
        ) ||
        !inOverlay(context, element)
      ) {
        return undefined
      }
      return { node: scroll.node, messageId: "contain" }
    })
  },
})
