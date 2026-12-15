import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { childValue } from "../internal/composition.ts"
import type { UiElement } from "../internal/elements.ts"
import {
  layoutChildren,
  knownContentLayout,
} from "../internal/layout-content.ts"
import { display, forLayout } from "../internal/layout-elements.ts"
import { hasClass } from "../internal/layout.ts"

const LIMIT =
  /^(?:(?:max-)?h-|size-|overflow-(?:y-)?(?:scroll|auto)$|\[(?:height|max-height|overflow(?:-y)?):)/u

const hasPanel = (context: Context, element: UiElement): boolean => {
  const items = layoutChildren(element)
  return element.children.some((child) => {
    const panel = items.get(child)
    if (panel !== undefined) {
      return (
        knownContentLayout(context, panel) &&
        /^(?:div|section|article|aside|main|form|nav|ul|ol|p|table)$/u.test(
          panel.tag
        ) &&
        panel.children.length > 0 &&
        !panel.classes.some(
          ({ base }) =>
            LIMIT.test(base) || /^(?:absolute|fixed|hidden)$/u.test(base)
        )
      )
    }
    const value = childValue(context, child)
    return (
      (value.type === "Identifier" && value.name === "children") ||
      (value.type === "MemberExpression" &&
        value.property.type === "Identifier" &&
        value.property.name === "children")
    )
  })
}

const centered = (element: UiElement): boolean => {
  const { classes } = element
  if (
    hasClass(classes, /^top-(?:1\/2|\[50%\])$/u) &&
    hasClass(
      classes,
      /^(?:-translate(?:-y)?-(?:1\/2|\[50%\])|translate(?:-y)?-\[-50%\])$/u
    )
  ) {
    return !hasClass(classes, /^(?:bottom-|inset-(?!x-))/u)
  }
  if (
    !hasClass(classes, /^inset(?:-y)?-0$/u) &&
    !(hasClass(classes, /^top-0$/u) && hasClass(classes, /^bottom-0$/u))
  ) {
    return false
  }
  const layout = display(element, "")
  if (layout === "grid") {
    return hasClass(classes, /^(?:place-)?(?:items|content)-center$/u)
  }
  return (
    layout === "flex" &&
    hasClass(
      classes,
      hasClass(classes, /^flex-col(?:-reverse)?$/u)
        ? /^justify-center$/u
        : /^(?:place-)?items-center$/u
    )
  )
}

export const overlayFitsViewport: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep tall content reachable inside vertically centered fixed panels.",
    },
    schema: [],
    messages: {
      viewport:
        "Cap the panel with max-h-[calc(100dvh-2rem)] and allow overflow-y-auto so tall content remains reachable.",
    },
  },
  createOnce(context) {
    return forLayout(context, (element) => {
      const fixed = element.classes.find(
        ({ base, variants }) => base === "fixed" && variants === ""
      )
      if (
        fixed === undefined ||
        !/^(?:div|section|article|aside|main|form|nav)$/u.test(element.tag) ||
        !knownContentLayout(context, element) ||
        element.classes.some(
          ({ base }) => LIMIT.test(base) || base === "pointer-events-none"
        ) ||
        !centered(element) ||
        !hasPanel(context, element)
      ) {
        return undefined
      }
      return { node: fixed.node, messageId: "viewport" }
    })
  },
})
