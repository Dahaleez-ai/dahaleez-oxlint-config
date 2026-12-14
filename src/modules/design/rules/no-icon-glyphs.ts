import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { blank } from "../internal/composition-branches.ts"
import { nativeTag } from "../internal/composition-view.ts"
import {
  childValue,
  compositionSchema,
  forComposition,
  propText,
} from "../internal/composition.ts"

const glyph = /^[←↑→↓↖↗↘↙⇐⇒➔➜➝➞➟➠➡⬅⬆⬇▶◀▲▼▴▾‹›«»❮❯✓✔✕✖✗✘☰⋮⋯]\uFE0F?$/u

export const noIconGlyphs: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Use an icon component or descriptive text for icon-only controls.",
    },
    schema: compositionSchema,
    messages: {
      glyph:
        "Replace this standalone glyph with an accessible icon or a descriptive text label.",
    },
  },
  createOnce(context) {
    return forComposition(
      context,
      (element, contract) => {
        const control =
          nativeTag(element) &&
          (element.tag === "button" ||
            (element.tag === "a" && element.props.has("href")) ||
            propText(context, element, "role") === "button")
        if (
          element.opaque ||
          (!control &&
            contract?.iconOnly !== true &&
            contract?.icon === undefined)
        ) {
          return
        }
        const children = element.children.filter(
          (item) => !blank(context, item)
        )
        const [child] = children
        if (children.length !== 1 || child === undefined) {
          return
        }
        const node = childValue(context, child)
        const label = node.type === "JSXText" ? node.value : staticString(node)
        if (label !== undefined && glyph.test(label.trim())) {
          context.report({ node: child, messageId: "glyph" })
        }
      },
      true
    )
  },
})
