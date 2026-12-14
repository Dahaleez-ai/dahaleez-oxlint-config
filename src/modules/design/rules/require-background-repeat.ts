import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { BACKGROUND_URL, hasClass } from "../internal/layout.ts"
import { branchUtilities } from "../internal/utilities.ts"

export const requireBackgroundRepeat: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "Declare whether a background image URL should repeat.",
    },
    schema: [],
    messages: {
      repeat:
        "Pair `{{token}}` with `bg-no-repeat` or an explicit repeat utility for a tiled image.",
    },
  },
  createOnce(context) {
    return branchUtilities(
      context,
      ({ base, token, node, variants }, group) => {
        if (
          !BACKGROUND_URL.test(base) ||
          hasClass(
            group,
            /^(?:bg-(?:no-repeat|repeat(?:-[xy]|-round|-space)?)$|\[background-repeat:)/u,
            variants
          )
        ) {
          return undefined
        }
        return { node, messageId: "repeat", data: { token } }
      },
      () =>
        context.sourceCode.text.includes("url(") || mayImportClasses(context)
    )
  },
})
