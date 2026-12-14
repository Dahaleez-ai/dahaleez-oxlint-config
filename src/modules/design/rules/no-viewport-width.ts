import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { utilities } from "../internal/utilities.ts"

export const noViewportWidth: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Avoid viewport-wide elements that can overflow a scrollable page.",
    },
    schema: [],
    messages: {
      width:
        "Replace `{{token}}` with `{{replacement}}` to fit the containing block without adding the scrollbar width.",
    },
  },
  createOnce(context) {
    return utilities(
      context,
      ({ node, token, base }) => {
        if (/^(?:min-)?w-screen$/u.test(base)) {
          return {
            node,
            messageId: "width",
            data: { token, replacement: token.replace("w-screen", "w-full") },
          }
        }
        return undefined
      },
      () =>
        context.sourceCode.text.includes("w-screen") ||
        mayImportClasses(context)
    )
  },
})
