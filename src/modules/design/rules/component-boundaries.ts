import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { stringListOption } from "../../../lib/options.ts"

export const componentBoundaries: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep component implementation imports behind declared public entry points.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          publicModules: {
            type: "array",
            items: { type: "string", minLength: 1 },
          },
        },
      },
    ],
    messages: {
      internal:
        "Import this component from the public entry `{{entry}}`. Internal modules under it are private.",
    },
  },
  createOnce(context) {
    let entries: ReadonlyArray<string> = []
    return {
      before() {
        entries = stringListOption(context, "publicModules") ?? []
        return entries.length > 0
      },
      ImportDeclaration(node) {
        if (
          node.importKind === "type" ||
          (node.specifiers.length > 0 &&
            node.specifiers.every(
              (part) =>
                part.type === "ImportSpecifier" && part.importKind === "type"
            ))
        ) {
          return
        }
        const source = node.source.value
        const entry = entries.find((path) => source.startsWith(`${path}/`))
        if (entry !== undefined && !entries.includes(source)) {
          context.report({
            node: node.source,
            messageId: "internal",
            data: { entry },
          })
        }
      },
    }
  },
})
