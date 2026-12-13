import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { utilities } from "../internal/utilities.ts"

export const requireVisibleFocus: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a visible focus indicator when removing the outline.",
    },
    schema: [],
    messages: {
      focus:
        "Remove `{{token}}` or pair it with a visible `focus-visible:ring-2` or outline width.",
    },
  },
  createOnce(context) {
    return utilities(
      context,
      ({ node, token, base }, group) => {
        if (!/^outline-(?:none|hidden|0)$/u.test(base)) {
          return undefined
        }
        if (
          !group.some(
            (item) =>
              /(?:^|:)focus(?:-visible)?:/u.test(item.variants) &&
              /^(?:ring(?:-[1-9]\d*)?|outline-[1-9]\d*)$/u.test(item.base)
          )
        ) {
          return { node, messageId: "focus", data: { token } }
        }
        return undefined
      },
      () => context.sourceCode.text.includes("outline-")
    )
  },
})
