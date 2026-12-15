import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { incomplete } from "../internal/token-kinds.ts"
import { covers, utilities } from "../internal/utilities.ts"
import type { Utility } from "../internal/utilities.ts"

const focus = /(?:^|:)focus(?:-visible)?:/u
const ring = /^(?:inset-)?ring(?:-[1-9]\d*|-\[[1-9]\d*(?:px|r?em)\])?$/u
const width = /^outline(?:-[1-9]\d*|-\[[1-9]\d*(?:px|r?em)\])?$/u
const style = /^outline-(?:solid|dashed|dotted|double)$/u

const applicable = (removal: Utility, item: Utility): boolean =>
  covers(removal.node, item.node) &&
  !incomplete(item.node, item.token) &&
  item.variants
    .split(":")
    .every(
      (part) =>
        part === "" ||
        part === "focus" ||
        part === "focus-visible" ||
        removal.variants.split(":").includes(part)
    )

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
        "Remove `{{token}}` or add `focus-visible:ring-2` or `focus-visible:outline-solid focus-visible:outline-2`.",
    },
  },
  createOnce(context) {
    return utilities(
      context,
      (item, group) => {
        if (
          !/^outline-(?:none|hidden|0)$/u.test(item.base) ||
          incomplete(item.node, item.token)
        ) {
          return undefined
        }
        const companions = group.filter((other) => applicable(item, other))
        const indicators = companions.filter((other) =>
          focus.test(other.variants)
        )
        // why: Tailwind 4 widths reuse --tw-outline-style. A width cannot undo a style of none.
        if (
          indicators.some((other) => ring.test(other.base)) ||
          (item.base === "outline-0"
            ? indicators.some((other) => width.test(other.base))
            : indicators.some((other) => style.test(other.base)) ||
              (indicators.some((other) => width.test(other.base)) &&
                companions.some(
                  (other) =>
                    style.test(other.base) && other.variants === item.variants
                )))
        ) {
          return undefined
        }
        return {
          node: item.node,
          messageId: "focus",
          data: { token: item.token },
        }
      },
      () =>
        context.sourceCode.text.includes("outline-") ||
        mayImportClasses(context)
    )
  },
})
