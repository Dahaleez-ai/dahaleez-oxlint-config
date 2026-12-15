import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { exposure, live } from "../internal/a11y-visibility.ts"
import { forElements } from "../internal/elements.ts"

export const noHiddenLiveRegion: Rule = defineRule({
  meta: {
    type: "problem",
    docs: { description: "Keep live regions exposed to assistive technology." },
    schema: [],
    messages: {
      hidden:
        "Expose this live region and its ancestors to assistive technology. Use `sr-only` for a visually hidden announcement.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      if (live(context, element) === undefined) {
        return
      }
      const state = exposure(context, element)
      if (state === "hidden" || state === "aria-hidden") {
        context.report({ node: element.node, messageId: "hidden" })
      }
    })
  },
})
