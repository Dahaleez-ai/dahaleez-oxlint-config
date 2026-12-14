import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { childValue } from "../internal/composition.ts"
import { knownLayout, forLayout } from "../internal/layout-elements.ts"
import { hasClass } from "../internal/layout.ts"

const TEXT_CONTAINER =
  /^(?:p|h[1-6]|li|blockquote|dd|dt|article|section|div|figcaption|label)$/u
const FIXED = /^(?:h|w)-(?:\d+(?:\.\d+)?|px|\[\d*\.?\d+(?:px|em|rem)\])$/u

export const preferMinSize: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Allow text containers to grow beyond their fixed height or flex size.",
    },
    schema: [],
    messages: {
      minimum:
        "Replace `{{token}}` with `{{replacement}}` to leave room for longer text.",
    },
  },
  createOnce(context) {
    return forLayout(context, (element) => {
      if (
        !knownLayout(context, element) ||
        !TEXT_CONTAINER.test(element.tag) ||
        !element.children.some((child) => {
          const value = childValue(context, child)
          return (
            value.type === "JSXText" ||
            (staticString(value)?.trim() ?? "") !== ""
          )
        })
      ) {
        return undefined
      }
      const { classes } = element
      for (const { node, token, base, variants } of classes) {
        if (
          !FIXED.test(base) ||
          hasClass(
            classes,
            /^(?:truncate|line-clamp-|overflow-|whitespace-nowrap|aspect-|rounded-full|shrink-0|flex-none)/u,
            variants
          )
        ) {
          continue
        }
        if (
          base.startsWith("w-") &&
          !hasClass(classes, /^(?:grow|flex-1|flex-auto)$/u, variants)
        ) {
          continue
        }
        if (
          element.tag === "div" &&
          !hasClass(
            classes,
            /^(?:grow|flex-1|flex-auto|break-words|wrap-anywhere)$/u,
            variants
          )
        ) {
          continue
        }
        return {
          node,
          messageId: "minimum",
          data: { token, replacement: token.replace(base, `min-${base}`) },
        }
      }
      return undefined
    })
  },
})
