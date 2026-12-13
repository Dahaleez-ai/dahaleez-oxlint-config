import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { keyName, staticString } from "../../../lib/ast.ts"
import { builderValues, jsxValue } from "../../../lib/ui.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { attributeName } from "../../tailwind/internal/classes.ts"

export const noStaticStyles: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Move fixed inline styles to classes while allowing runtime values and CSS custom properties.",
    },
    schema: [],
    messages: {
      style:
        "Move this fixed inline style to a reusable class. Keep only runtime values inline.",
      property:
        "Move `{{property}}` to a theme utility. Keep only runtime values inline.",
    },
  },
  createOnce(context) {
    const seen = new Set<ESTree.Node>()
    const inspect = (input: ESTree.Node): void => {
      const value = resolveConst(context, input)
      if (seen.has(value)) {
        return
      }
      seen.add(value)
      if ((staticString(value)?.trim() ?? "") !== "") {
        context.report({ node: value, messageId: "style" })
      }
      if (value.type !== "ObjectExpression") {
        return
      }
      for (const part of value.properties) {
        if (part.type !== "Property") {
          continue
        }
        const property = keyName(part.key, part.computed)
        const init = resolveConst(context, part.value)
        if (
          property !== undefined &&
          !property.startsWith("--") &&
          (staticString(init) !== undefined ||
            (init.type === "Literal" && typeof init.value === "number"))
        ) {
          context.report({
            node: part,
            messageId: "property",
            data: { property },
          })
        }
      }
    }
    return {
      before() {
        seen.clear()
        return context.sourceCode.text.includes("style")
      },
      JSXAttribute(node) {
        const value = jsxValue(node)
        if (attributeName(node) === "style" && value !== null) {
          inspect(value)
        }
      },
      CallExpression(node) {
        for (const value of builderValues(context, node, "style")) {
          inspect(value)
        }
      },
    }
  },
})
