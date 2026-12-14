import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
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
    const check = (node: ESTree.Node): void => {
      const source = staticString(node)
      if (source === undefined || entries.includes(source)) {
        return
      }
      const entry = entries.find((path) => source.startsWith(`${path}/`))
      if (entry !== undefined) {
        context.report({ node, messageId: "internal", data: { entry } })
      }
    }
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
        check(node.source)
      },
      ExportNamedDeclaration(node) {
        if (
          node.source &&
          node.exportKind !== "type" &&
          node.specifiers.some((part) => part.exportKind !== "type")
        ) {
          check(node.source)
        }
      },
      ExportAllDeclaration(node) {
        if (node.exportKind !== "type") {
          check(node.source)
        }
      },
      ImportExpression(node) {
        check(node.source)
      },
    }
  },
})
