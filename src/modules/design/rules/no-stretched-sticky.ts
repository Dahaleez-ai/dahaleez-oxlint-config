import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import {
  display,
  forLayout,
  knownLayout,
  layoutClass,
} from "../internal/layout-elements.ts"
import { hasClass } from "../internal/layout.ts"

const ALIGNMENT =
  /^(?:items|place-items)-(?:start|end|center|baseline|stretch)$/u
const SELF = /^(?:self|place-self)-(?:start|end|center|baseline|stretch)$/u

export const noStretchedSticky: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Prevent a sticky grid item from stretching to the full height of its track.",
    },
    schema: [],
    messages: {
      stretch:
        "Add `self-start` to this sticky grid item, align the grid with `items-start`, or give the item an explicit height.",
    },
  },
  createOnce(context) {
    return forLayout(context, (element) => {
      const { parent, classes } = element
      if (
        parent === undefined ||
        !classes.some((item) => item.base === "sticky") ||
        !knownLayout(context, element) ||
        !knownLayout(context, parent) ||
        element.tag === "img"
      ) {
        return undefined
      }
      for (const { base, node, variants } of classes) {
        if (
          base !== "sticky" ||
          display(parent, variants) !== "grid" ||
          hasClass(classes, /^(?:h-(?!auto$)|size-|aspect-)/u, variants)
        ) {
          continue
        }
        const alignment =
          layoutClass(element, SELF, variants) ??
          layoutClass(parent, ALIGNMENT, variants)
        if (alignment === undefined || alignment.base.endsWith("-stretch")) {
          return { node, messageId: "stretch" }
        }
      }
      return undefined
    })
  },
})
