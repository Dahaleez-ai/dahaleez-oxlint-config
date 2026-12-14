import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import type { UiElement } from "../internal/elements.ts"
import { knownLayout, pixels, forLayout } from "../internal/layout-elements.ts"
import type { Utility } from "../internal/utilities.ts"

const RADII: ReadonlyMap<string, number> = new Map([
  ["none", 0],
  ["xs", 2],
  ["sm", 4],
  ["md", 6],
  ["lg", 8],
  ["xl", 12],
  ["2xl", 16],
  ["3xl", 24],
  ["4xl", 32],
])

const length = (item: Utility): number | undefined => {
  const value = item.base.slice(item.base.indexOf("-") + 1)
  const raw = /^\[(.+)\]$/u.exec(value)?.[1]
  if (raw !== undefined) {
    return pixels(raw)
  }
  if (item.base.startsWith("rounded-")) {
    return RADII.get(value)
  }
  if (value === "px") {
    return 1
  }
  return /^\d+(?:\.\d+)?$/u.test(value) ? Number(value) * 4 : undefined
}

const single = (element: UiElement, pattern: RegExp): Utility | undefined => {
  const items = element.classes.filter((item) => pattern.test(item.base))
  return items.length === 1 && items[0]?.variants === "" ? items[0] : undefined
}

export const concentricRadius: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Keep the corners of a single nested panel concentric with its uniformly padded parent.",
    },
    schema: [],
    messages: {
      radius:
        "Use an inner radius of {{px}}px to match the outer radius minus its padding.",
    },
  },
  createOnce(context) {
    return forLayout(context, (element) => {
      const { parent } = element
      if (
        !element.classes.some((item) => item.base.startsWith("rounded-")) ||
        !/^(?:div|section|article|aside|main|figure|header|footer|nav|ul|ol)$/u.test(
          element.tag
        ) ||
        parent?.children.length !== 1 ||
        !knownLayout(context, parent) ||
        !knownLayout(context, element) ||
        parent.classes.some((item) =>
          /^(?:border(?:-|$)|ring(?:-|$))/u.test(item.base)
        ) ||
        element.classes.some((item) =>
          /^(?:-?m[xysetblr]?-|absolute|fixed|translate-|scale-)/u.test(
            item.base
          )
        )
      ) {
        return undefined
      }
      const padding = single(parent, /^p[xysetblr]?-/u)
      const outer = single(parent, /^rounded(?:-|$)/u)
      const inner = single(element, /^rounded(?:-|$)/u)
      if (padding?.base.startsWith("p-") !== true || !outer || !inner) {
        return undefined
      }
      const inset = length(padding)
      const radius = length(outer)
      const childRadius = length(inner)
      if (
        inset === undefined ||
        radius === undefined ||
        childRadius === undefined ||
        radius === 0
      ) {
        return undefined
      }
      const px = Math.max(0, radius - inset)
      if (Math.abs(px - childRadius) > 0.01) {
        return { node: inner.node, messageId: "radius", data: { px } }
      }
      return undefined
    })
  },
})
