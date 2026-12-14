import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { propText } from "../internal/composition.ts"
import {
  knownLayout,
  layoutClass,
  VERTICAL_SCROLL,
  forLayout,
} from "../internal/layout-elements.ts"
import { canCoexist } from "../internal/layout.ts"

export const requireScrollPadding: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Keep focused menu items clear of the padding on vertical scroll containers.",
    },
    schema: [],
    messages: {
      padding:
        "Add `{{replacement}}` to keep scrolled menu items inside the padded area.",
    },
  },
  createOnce(context) {
    return forLayout(context, (element) => {
      if (
        !knownLayout(context, element) ||
        !["menu", "listbox"].includes(propText(context, element, "role") ?? "")
      ) {
        return undefined
      }
      const scroll = element.classes.find((item) =>
        VERTICAL_SCROLL.test(item.base)
      )
      if (scroll === undefined) {
        return undefined
      }
      for (const side of ["t", "b"]) {
        const padding = layoutClass(
          element,
          side === "t" ? /^p[yt]?-/u : /^p[yb]?-/u,
          scroll.variants
        )
        if (
          padding === undefined ||
          !canCoexist(scroll.node, padding.node) ||
          !/^p[ytb]?-(?:px|[1-9]\d*(?:\.\d+)?|0\.[1-9]\d*|\[[1-9]\d*(?:px|rem|em)\])$/u.test(
            padding.base
          )
        ) {
          continue
        }
        const applied = layoutClass(
          element,
          side === "t" ? /^scroll-p[yt]?-/u : /^scroll-p[yb]?-/u,
          scroll.variants
        )
        if (applied === undefined || /^scroll-p[ytb]?-0$/u.test(applied.base)) {
          return {
            node: padding.node,
            messageId: "padding",
            data: {
              replacement: `scroll-${padding.base.replace(/^p-/u, "py-")}`,
            },
          }
        }
      }
      return undefined
    })
  },
})
