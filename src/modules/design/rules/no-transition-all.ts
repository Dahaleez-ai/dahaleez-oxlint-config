import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import { keyName } from "../../../lib/ast.ts"
import { fixedCss } from "../internal/paint.ts"
import { presentationValues } from "../internal/presentation.ts"
import { incomplete } from "../internal/token-kinds.ts"
import { transitionValues } from "../internal/transition-values.ts"
import { utility } from "../internal/utilities.ts"

const targetsAll = (value: string): boolean => {
  // why: A fallback inside var(--property, all) does not prove the active property.
  let depth = 0
  for (const word of value.match(/[()]|[^(),\s]+/gu) ?? []) {
    if (word === "(") {
      depth += 1
    } else if (word === ")") {
      depth -= 1
    } else if (depth === 0 && word.toLowerCase() === "all") {
      return true
    }
  }
  return false
}

const allClass = (base: string): boolean => {
  if (base === "transition-all") {
    return true
  }
  const value = /^(?:transition-\[|\[transition(?:-property)?:)(.+)\]$/u.exec(
    base
  )?.[1]
  return value !== undefined && targetsAll(value.replaceAll("_", " "))
}

const allStyle = (context: Context, input: ESTree.Node): boolean => {
  for (const part of presentationValues(context, input)) {
    const text = fixedCss(context, part)
    if (typeof text === "string" && targetsAll(text)) {
      return true
    }
    if (
      part.type === "TemplateLiteral" &&
      /^\s*all[\s,]/iu.test(part.quasis[0]?.value.cooked ?? "")
    ) {
      return true
    }
  }
  return false
}

export const noTransitionAll: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require explicit transition properties instead of transitioning every property.",
    },
    schema: [],
    messages: {
      all: "Replace `{{token}}` with a targeted transition such as `transition-[opacity,scale]`.",
      style:
        "Name the properties that change in `{{property}}` instead of transitioning all properties.",
    },
  },
  createOnce(context) {
    const styles = new Set<ESTree.Node>()
    const visitor = transitionValues(
      context,
      ({ node, text }) => {
        for (const token of text.match(/\S+/gu) ?? []) {
          if (allClass(utility(node, token).base) && !incomplete(node, token)) {
            context.report({ node, messageId: "all", data: { token } })
          }
        }
      },
      (input) => {
        for (const style of presentationValues(context, input, styles)) {
          if (style.type !== "ObjectExpression") {
            continue
          }
          // why: A later spread or computed key can overwrite the transition.
          for (const part of style.properties.toReversed()) {
            if (part.type === "SpreadElement") {
              break
            }
            const property = keyName(part.key, part.computed)
            if (property === undefined) {
              break
            }
            if (
              property === "transition" ||
              property === "transitionProperty" ||
              property === "transition-property"
            ) {
              if (allStyle(context, part.value)) {
                context.report({
                  node: part,
                  messageId: "style",
                  data: { property },
                })
              }
              break
            }
          }
        }
      }
    )
    return {
      ...visitor,
      before() {
        styles.clear()
        return visitor.before?.() !== false
      },
    }
  },
})
