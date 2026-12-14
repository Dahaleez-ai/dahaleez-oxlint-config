import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { keyName, staticString } from "../../../lib/ast.ts"
import { stringListOption } from "../../../lib/options.ts"
import { contractValue } from "../internal/contract-values.ts"
import { fixedCss, rawPaint } from "../internal/paint.ts"
import {
  forPresentation,
  presentationValues,
} from "../internal/presentation.ts"

export const noStaticStyles: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Move inline styles and style tags to classes and pass runtime values through CSS custom properties.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          allowDynamicProperties: { type: "array", items: { type: "string" } },
          allowColors: { type: "array", items: { type: "string" } },
        },
      },
    ],
    messages: {
      tag: "Move this style tag into the project stylesheet and apply classes.",
      style: "Move these inline declarations into a reusable class.",
      opaque:
        "Use an explicit style object with CSS custom properties so its declarations can be checked.",
      property:
        "Move `{{property}}` to a class. Pass any runtime value through a CSS custom property.",
      color:
        "Replace `{{color}}` in `{{property}}` with a semantic color variable.",
    },
  },
  createOnce(context) {
    const seen = new Set<ESTree.Node>()
    let dynamic: ReadonlySet<string> = new Set()
    let colors: ReadonlySet<string> = new Set()

    const declaration = (
      part: ESTree.ObjectProperty | ESTree.ObjectMethodProperty
    ): void => {
      const key = part.computed ? contractValue(context, part.key) : part.key
      const property = keyName(key, part.computed)
      if (property === undefined || part.kind !== "init" || part.method) {
        context.report({ node: part, messageId: "opaque" })
        return
      }
      for (const value of presentationValues(context, part.value)) {
        if (property.startsWith("--")) {
          const color = rawPaint(context, value, colors)
          if (color !== undefined) {
            context.report({
              node: value,
              messageId: "color",
              data: { color, property },
            })
          }
        } else if (
          !dynamic.has(property) ||
          value.type === "Literal" ||
          fixedCss(context, value) !== undefined
        ) {
          context.report({
            node: part,
            messageId: "property",
            data: { property },
          })
          return
        }
      }
    }

    const inspect = (input: ESTree.Node): void => {
      for (const value of presentationValues(context, input, seen)) {
        if (value.type !== "ObjectExpression") {
          context.report({
            node: value,
            messageId: staticString(value) === undefined ? "opaque" : "style",
          })
          continue
        }
        for (const part of value.properties) {
          if (part.type === "SpreadElement") {
            inspect(part.argument)
          } else {
            declaration(part)
          }
        }
      }
    }

    return {
      ...forPresentation(
        context,
        (_tag, name, value) => {
          if (name === "style") {
            inspect(value)
          }
        },
        (node) => context.report({ node, messageId: "tag" })
      ),
      before() {
        seen.clear()
        dynamic = new Set(stringListOption(context, "allowDynamicProperties"))
        colors = new Set(stringListOption(context, "allowColors"))
        return context.sourceCode.text.includes("style")
      },
    }
  },
})
