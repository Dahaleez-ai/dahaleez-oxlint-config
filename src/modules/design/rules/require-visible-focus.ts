import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { covers, utilities } from "../internal/utilities.ts"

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
      ({ node, token, base, variants }, group) => {
        if (!/^outline-(?:none|hidden|0)$/u.test(base)) {
          return undefined
        }
        if (
          !group.some(
            (item) =>
              covers(node, item.node) &&
              item.variants
                .split(":")
                .every(
                  (part) =>
                    part === "" ||
                    part === "focus" ||
                    part === "focus-visible" ||
                    variants.split(":").includes(part)
                ) &&
              /(?:^|:)focus(?:-visible)?:/u.test(item.variants) &&
              /^(?:ring(?:-[1-9]\d*)?|outline-[1-9]\d*)$/u.test(item.base)
          )
        ) {
          return { node, messageId: "focus", data: { token } }
        }
        return undefined
      },
      () =>
        context.sourceCode.text.includes("outline-") ||
        mayImportClasses(context)
    )
  },
})
