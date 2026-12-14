import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { canCoexist, hasClass, layoutFlag } from "../internal/layout.ts"
import { utilities } from "../internal/utilities.ts"

export const requireWrapGap: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require a gap for wrapped flex layouts that distribute remaining space between items.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: { consistentGap: { type: "boolean" } },
      },
    ],
    messages: {
      gap: "Set an explicit gap for the wrapped items or remove `{{token}}` so the last line is not spread out.",
    },
  },
  createOnce(context) {
    return utilities(
      context,
      ({ base, token, node, variants }, group) => {
        if (base !== "justify-between") {
          return undefined
        }
        const active = group.filter((item) => canCoexist(node, item.node))
        if (
          !hasClass(active, /^(?:inline-)?flex$/u, variants) ||
          !hasClass(active, /^flex-wrap(?:-reverse)?$/u, variants) ||
          hasClass(active, /^gap(?:-[xy])?-/u, variants)
        ) {
          return undefined
        }
        return { node, messageId: "gap", data: { token } }
      },
      () =>
        (context.sourceCode.text.includes("justify-between") ||
          mayImportClasses(context)) &&
        layoutFlag(context, "consistentGap", true)
    )
  },
})
