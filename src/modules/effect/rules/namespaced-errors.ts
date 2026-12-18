import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { effectFactorySuperclass } from "../../../lib/effect-imports.ts"
import { stringListOption } from "../../../lib/options.ts"

const qualified =
  /^(?:[a-zA-Z][\w-]*(?:\.[a-zA-Z][\w-]*)+|@[\w-]+(?:\/[\w-]+)+)$/u
export const namespacedErrors: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require qualified literal Schema.TaggedError tags, preserving explicit legacy wire tags.",
    },
    schema: [
      {
        type: "object",
        properties: {
          legacy: {
            type: "array",
            items: { type: "string" },
            uniqueItems: true,
          },
        },
        additionalProperties: false,
      },
    ],
    messages: {
      namespace:
        "Use a literal `Module.Name` or `@scope/Name` tag. A shared bare tag can match an unrelated failure. Preserve existing wire tags with a file-specific `legacy` list.",
    },
  },
  createOnce(context) {
    const check = (node: ESTree.Class): void => {
      const call = effectFactorySuperclass(
        context,
        node,
        "Schema",
        "TaggedError"
      )
      if (!call) {
        return
      }
      const tag = call.arguments[0]
      const value = tag && staticString(tag)
      if (
        value === undefined ||
        (!qualified.test(value) &&
          stringListOption(context, "legacy")?.includes(value) !== true)
      ) {
        context.report({ node: tag ?? call, messageId: "namespace" })
      }
    }
    return { ClassDeclaration: check, ClassExpression: check }
  },
})
