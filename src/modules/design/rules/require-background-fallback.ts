import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { BACKGROUND_URL, hasClass } from "../internal/layout.ts"
import { branchUtilities } from "../internal/utilities.ts"

const BACKGROUND_COLOR =
  /^(?:\[background-color:|bg-(?:\[(?:color:|#|(?:var|rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color)\()|\((?:color:)?--|(?!(?:transparent|none|auto|cover|contain|center|top|right|bottom|left|fixed|local|scroll|repeat|no-repeat|clip|origin|blend|size|position|gradient|linear|radial|conic)(?:-|$))[a-z][\w-]*(?:\/.+)?$))/iu

export const requireBackgroundFallback: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "Require a fallback color behind a background image URL.",
    },
    schema: [],
    messages: {
      fallback:
        "Add a background color alongside `{{token}}` so content stays readable if the image cannot load.",
    },
  },
  createOnce(context) {
    return branchUtilities(
      context,
      ({ base, token, node, variants }, group) => {
        if (
          !BACKGROUND_URL.test(base) ||
          hasClass(group, BACKGROUND_COLOR, variants)
        ) {
          return undefined
        }
        return { node, messageId: "fallback", data: { token } }
      },
      () =>
        context.sourceCode.text.includes("url(") || mayImportClasses(context)
    )
  },
})
