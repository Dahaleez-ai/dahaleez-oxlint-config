import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"

export const fontPreloadCrossorigin: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Use the same CORS mode for font preloads and font requests.",
    },
    schema: [],
    messages: {
      cors: 'Add crossOrigin="anonymous" so the browser can reuse the preloaded font.',
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      if (
        element.tag === "link" &&
        element.from === undefined &&
        !element.opaque &&
        !element.props.has("crossOrigin") &&
        !element.props.has("crossorigin") &&
        propText(context, element, "as")?.toLowerCase() === "font" &&
        propText(context, element, "rel")
          ?.toLowerCase()
          .split(/\s+/u)
          .includes("preload") === true
      ) {
        context.report({ node: element.node, messageId: "cors" })
      }
    })
  },
})
