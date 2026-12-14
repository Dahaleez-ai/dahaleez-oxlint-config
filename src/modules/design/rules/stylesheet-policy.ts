import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { stringListOption } from "../../../lib/options.ts"
import { inspectStylesheets } from "../internal/stylesheet-checks.ts"
import { stylesheets } from "../internal/stylesheet-files.ts"
import type { StylesheetImport } from "../internal/stylesheet-files.ts"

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
    const imports: Array<StylesheetImport> = []
    let external = false
    const add = (source: ESTree.Node): void => {
      const path = staticString(source)
      if (path === undefined || !path.endsWith(".css")) {
        return
      }
      if (/^\.\.?\//u.test(path) && !/[?#\\:]/u.test(path)) {
        imports.push({ source, path })
      } else {
        external = true
      }
    }
    return {
      before() {
        imports.length = 0
        external = false
        return context.sourceCode.text.includes(".css")
      },
      ImportDeclaration(node) {
        if (
          node.importKind !== "type" &&
          (node.specifiers.length === 0 ||
            node.specifiers.some(
              (specifier) =>
                specifier.type !== "ImportSpecifier" ||
                specifier.importKind !== "type"
            ))
        ) {
          add(node.source)
        }
      },
      ImportExpression(node) {
        add(node.source)
      },
      "Program:exit"() {
        if (imports.length === 0) {
          return
        }
        const { files, complete } = stylesheets(
          context.cwd,
          context.filename,
          imports
        )
        inspectStylesheets(
          files,
          stringListOption(context, "defined"),
          complete && !external,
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
      },
    }
  },
})
