import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import {
  knownLayout,
  layoutClass,
  forLayout,
} from "../internal/layout-elements.ts"
import { canCoexist, hasClass } from "../internal/layout.ts"

const SIZED =
  /^(?:[wh]|size)-(?:\d+(?:\.\d+)?(?:\/\d+)?|px|full|screen|[dls]v[hw]|\[\d*\.?\d+(?:px|rem|em|%|[dls]?v[hw])\])$/u

export const requireImageFit: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Specify object fit when CSS constrains both image dimensions.",
    },
    schema: [],
    messages: {
      fit: "Choose `object-cover` or `object-contain` for this image, or leave one dimension automatic.",
    },
  },
  createOnce(context) {
    return forLayout(context, (element) => {
      if (element.tag !== "img" || !knownLayout(context, element)) {
        return undefined
      }
      for (const { node, base, variants } of element.classes) {
        if (
          !SIZED.test(base) ||
          hasClass(
            element.classes,
            /^(?:object-(?:cover|contain|fill|none|scale-down)$|\[object-fit:)/u,
            variants
          )
        ) {
          continue
        }
        const width = layoutClass(element, /^(?:w|size)-/u, variants)
        const height = layoutClass(element, /^(?:h|size)-/u, variants)
        if (
          width !== undefined &&
          height !== undefined &&
          canCoexist(width.node, height.node) &&
          SIZED.test(width.base) &&
          SIZED.test(height.base)
        ) {
          return { node, messageId: "fit" }
        }
      }
      return undefined
    })
  },
})
