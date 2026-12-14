import { defineRule } from "@oxlint/plugins"
import type { Rule, Context } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { propText, childValue } from "../internal/composition.ts"
import type { UiElement } from "../internal/elements.ts"
import { interaction, interactionSchema } from "../internal/interaction.ts"

const textScript = (
  context: Context,
  element: UiElement
): "arabic" | "latin" | undefined => {
  const text = element.children
    .map((child) => {
      const value = childValue(context, child)
      return value.type === "JSXText"
        ? value.value
        : (staticString(value) ?? "")
    })
    .join("")
  const arabic = /\p{Script=Arabic}/u.test(text)
  const latin = /\p{Script=Latin}/u.test(text)
  if (arabic || latin) {
    if (arabic && latin) {
      return undefined
    }
    return arabic ? "arabic" : "latin"
  }
  const lang = propText(context, element, "lang")
  if (lang !== undefined && /^ar(?:-|$)/iu.test(lang)) {
    return "arabic"
  }
  return lang !== undefined &&
    /^(?:en|fr|de|es|it|pt|nl|tr|id|vi)(?:-|$)/iu.test(lang)
    ? "latin"
    : undefined
}

export const letterSpacing: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Restrict tracking to approved utilities for the text’s script.",
    },
    schema: interactionSchema,
    messages: {
      tracking:
        "Replace `{{token}}` with an approved {{script}} tracking utility or remove it.",
    },
  },
  createOnce(context) {
    return interaction(context, "tracking", (element, contract, report) => {
      const script = textScript(context, element)
      if (script === undefined) {
        return
      }
      const allowed = contract?.tracking?.[script]
      if (allowed === undefined) {
        return
      }
      const invalid = element.classes.find(
        ({ base, token }) =>
          /^-?tracking-/u.test(base) &&
          !allowed.includes(base) &&
          !allowed.includes(token)
      )
      if (invalid) {
        report({
          node: invalid.node,
          messageId: "tracking",
          data: { token: invalid.token, script },
        })
      }
    })
  },
})
