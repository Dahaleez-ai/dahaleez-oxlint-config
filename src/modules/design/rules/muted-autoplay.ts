import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { flag } from "../internal/a11y-visibility.ts"
import { forElements } from "../internal/elements.ts"
import { uncontrolledAutoplay } from "../internal/layout-media.ts"

export const mutedAutoplay: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Mute autoplaying videos that have no native controls.",
    },
    schema: [],
    messages: {
      mute: "Mute this autoplaying video, enable controls or remove autoplay.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      if (
        uncontrolledAutoplay(context, element) &&
        flag(context, element, "muted") === false
      ) {
        context.report({ node: element.node, messageId: "mute" })
      }
    })
  },
})
