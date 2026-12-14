import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { stringListOption } from "../../../lib/options.ts"
import { inspectStylesheets } from "../internal/stylesheet-checks.ts"
import { forStylesheets } from "../internal/stylesheet-visitor.ts"

export const stylesheetPolicy: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Check root scrolling, hover guards, backgrounds and theme variables in imported local stylesheets.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: { defined: { type: "array", items: { type: "string" } } },
      },
    ],
    messages: {
      gutter:
        "{{location}} Add `scrollbar-gutter: stable` to the scrolling root to reserve scrollbar space.",
      hover:
        "{{location}} Guard `:hover` with `@media (hover: hover)` or add a matching focus alternative.",
      theme:
        "{{location}} Keep only custom properties and `@keyframes` inside `@theme`. Move other styles outside it.",
      variable:
        "{{location}} Define `{{name}}` or provide a fallback in `var({{name}}, …)`.",
      fallback: "{{location}} Add a background color behind the image URL.",
      repeat:
        "{{location}} Set `background-repeat` explicitly for the image URL.",
    },
  },
  createOnce(context) {
    return forStylesheets(context, ({ files, complete }) => {
      inspectStylesheets(
        files,
        stringListOption(context, "defined"),
        complete,
        (file, node, messageId, name) => {
          const start = node.source?.start
          if (start) {
            const location = `${file.path}:${start.line}:${start.column}`
            context.report({
              node: file.source,
              messageId,
              data: { location, name: name ?? "" },
            })
          }
        }
      )
    })
  },
})
