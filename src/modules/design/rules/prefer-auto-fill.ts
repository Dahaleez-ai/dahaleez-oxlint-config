import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { layoutFlag } from "../internal/layout.ts"
import { utilities } from "../internal/utilities.ts"

export const preferAutoFill: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Prefer auto-fill over auto-fit when the project requires empty grid tracks to retain their space.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: { fixedTracks: { type: "boolean" } },
      },
    ],
    messages: {
      tracks:
        "Use `auto-fill` in `{{token}}` to keep empty grid tracks in the layout.",
    },
  },
  createOnce(context) {
    return utilities(
      context,
      ({ base, token, node }) => {
        if (
          !/^(?:grid-(?:cols|rows)-\[|\[grid-template-(?:columns|rows):).*repeat\(_*auto-fit_*,/u.test(
            base
          )
        ) {
          return undefined
        }
        return { node, messageId: "tracks", data: { token } }
      },
      () =>
        (context.sourceCode.text.includes("auto-fit") ||
          mayImportClasses(context)) &&
        layoutFlag(context, "fixedTracks", false)
    )
  },
})
