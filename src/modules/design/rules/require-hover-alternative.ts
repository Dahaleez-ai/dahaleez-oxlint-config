import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { canCoexist } from "../internal/layout.ts"
import { utilities } from "../internal/utilities.ts"

export const requireHoverAlternative: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Guard explicit hover selectors with a pointer media query or supply a keyboard alternative.",
    },
    schema: [],
    messages: {
      hover:
        "Use the media-guarded `hover:` variant or provide a matching focus alternative for `{{token}}`.",
    },
  },
  createOnce(context) {
    return utilities(
      context,
      ({ base, token, node, variants }, group) => {
        // why: Generated hover utilities already include a hover-capability media query.
        if (
          !variants.includes("[&:hover]:") ||
          /(?:@media.*\((?:any-)?(?:hover:hover|pointer:fine)\)|(?:^|:)(?:any-)?pointer-fine:)/u.test(
            variants
          )
        ) {
          return undefined
        }
        const prefix = variants.replace("[&:hover]:", "")
        if (
          group.some(
            (item) =>
              item.base === base &&
              canCoexist(node, item.node) &&
              item.variants.replace(
                /(?:^|(?<=:))(?:active|focus(?:-visible|-within)?|\[&:(?:active|focus(?:-visible|-within)?)\]):/u,
                ""
              ) === prefix
          )
        ) {
          return undefined
        }
        return { node, messageId: "hover", data: { token } }
      },
      () =>
        context.sourceCode.text.includes(":hover") || mayImportClasses(context)
    )
  },
})
