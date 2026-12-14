import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { utilities } from "../internal/utilities.ts"

export const noForcedScrollbars: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Prefer automatic overflow to forcing scrollbars on empty or short content.",
    },
    schema: [],
    messages: {
      scroll:
        "Replace `{{token}}` with `{{replacement}}` unless the scrollbar must always be visible.",
    },
  },
  createOnce(context) {
    return utilities(
      context,
      ({ base, token, node }) => {
        if (
          !/^(?:overflow(?:-[xy])?-scroll|\[overflow(?:-[xy])?:scroll\])$/u.test(
            base
          )
        ) {
          return undefined
        }
        return {
          node,
          messageId: "scroll",
          data: {
            token,
            replacement: token.replace(base, base.replace("scroll", "auto")),
          },
        }
      },
      () =>
        context.sourceCode.text.includes("overflow") ||
        mayImportClasses(context)
    )
  },
})
