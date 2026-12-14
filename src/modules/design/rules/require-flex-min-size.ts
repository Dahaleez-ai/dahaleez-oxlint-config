import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import {
  display,
  forLayout,
  knownLayout,
  layoutClass,
} from "../internal/layout-elements.ts"
import { hasClass } from "../internal/layout.ts"

export const requireFlexMinSize: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Allow truncating flex children to shrink along the parent’s main axis.",
    },
    schema: [],
    messages: {
      minimum:
        "Set `{{minimum}}` on the truncating flex child so it can shrink along the main axis.",
    },
  },
  createOnce(context) {
    return forLayout(context, (element) => {
      const { parent, classes } = element
      if (
        parent === undefined ||
        !classes.some((item) => /^(?:truncate|line-clamp-)/u.test(item.base)) ||
        !knownLayout(context, element) ||
        !knownLayout(context, parent)
      ) {
        return undefined
      }
      for (const { base, variants, node } of classes) {
        if (
          !/^(?:truncate|line-clamp-[1-9]\d*)$/u.test(base) ||
          display(parent, variants) !== "flex" ||
          hasClass(
            classes,
            /^(?:absolute|fixed|flex-none|shrink-0)$/u,
            variants
          )
        ) {
          continue
        }
        const direction = layoutClass(
          parent,
          /^flex-(?:row|col)(?:-reverse)?$/u,
          variants
        )
        const column = direction?.base.startsWith("flex-col") === true
        if (
          !hasClass(
            classes,
            column
              ? /^min-h-(?:0|\[0(?:px|rem)?\])$/u
              : /^min-w-(?:0|\[0(?:px|rem)?\])$/u,
            variants
          )
        ) {
          return {
            node,
            messageId: "minimum",
            data: { minimum: column ? "min-h-0" : "min-w-0" },
          }
        }
      }
      return undefined
    })
  },
})
