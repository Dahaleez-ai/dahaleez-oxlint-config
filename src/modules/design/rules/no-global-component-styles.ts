import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { stringListOption } from "../../../lib/options.ts"
import { globalFindings } from "../internal/global-css.ts"
import { forStylesheets } from "../internal/stylesheet-visitor.ts"

const strings = {
  type: "array",
  items: { type: "string", minLength: 1 },
} as const
export const noGlobalComponentStyles: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow global CSS overrides targeting component attributes and protected class names.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          allowFiles: strings,
          protectedClasses: strings,
          protectedAttributes: strings,
        },
      },
    ],
    messages: {
      override:
        "{{location}} targets a protected component. Use a component variant or change its owning stylesheet.",
    },
  },
  createOnce(context) {
    return forStylesheets(context, ({ files }) => {
      const options = {
        allowFiles: stringListOption(context, "allowFiles") ?? [],
        protectedClasses: stringListOption(context, "protectedClasses") ?? [],
        protectedAttributes:
          stringListOption(context, "protectedAttributes") ?? [],
      }
      for (const file of files) {
        for (const location of globalFindings(file, options)) {
          context.report({
            node: file.source,
            messageId: "override",
            data: { location },
          })
        }
      }
    })
  },
})
