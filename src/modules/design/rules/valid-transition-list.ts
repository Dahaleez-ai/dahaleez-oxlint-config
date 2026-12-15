import { defineRule } from "@oxlint/plugins"
import type { Diagnostic, Rule } from "@oxlint/plugins"

import { incomplete } from "../internal/token-kinds.ts"
import {
  propertyList,
  transitionValues,
} from "../internal/transition-values.ts"
import { utility } from "../internal/utilities.ts"
import type { Utility } from "../internal/utilities.ts"

const list =
  /(?:^|\s)((?:\S+:)?!?(?:(?:transition|will-change)-\[|\[(?:transition-property|will-change):)[^[\]]*\]!?)(?=\s|$)/gu
const aliases = new Map([
  ["colors", "color,background-color,border-color"],
  ["shadow", "box-shadow"],
  ["shadows", "box-shadow"],
  ["bg", "background-color"],
  ["bg-color", "background-color"],
  ["transforms", "transform"],
])

// why: Catch omissions and transposed letters without rejecting unfamiliar CSS properties.
for (const property of [
  "transform",
  "translate",
  "rotate",
  "opacity",
  "scale",
  "filter",
  "box-shadow",
  "background-color",
  "border-color",
  "border-radius",
]) {
  for (let index = 0; index < property.length; index += 1) {
    const left = property.slice(0, index)
    const right = property.slice(index + 1)
    aliases.set(left + right, property)
    const letter = property.slice(index, index + 1)
    if (right.length > 0 && !right.startsWith(letter)) {
      aliases.set(left + right.slice(0, 1) + letter + right.slice(1), property)
    }
  }
}

const checkList = ({ base, token, node }: Utility): Diagnostic | undefined => {
  const properties = propertyList(base)
  if (
    /\s/u.test(token) ||
    properties?.some((name) => name === "" || /\s/u.test(name)) === true
  ) {
    return { node, messageId: "list", data: { token } }
  }
  if (properties === undefined) {
    return undefined
  }
  const exclusive = /^(?:will-change-|\[will-change:)/u.test(base)
    ? "auto"
    : "none"
  for (const name of properties) {
    if (
      properties.length > 1 &&
      (name === exclusive ||
        /^(?:revert|revert-layer|initial|inherit|unset)$/u.test(name))
    ) {
      return { node, messageId: "keyword", data: { token, name } }
    }
    const replacement = aliases.get(name)
    if (replacement !== undefined) {
      return { node, messageId: "property", data: { token, name, replacement } }
    }
  }
  return undefined
}

export const validTransitionList: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require comma-separated CSS properties in Tailwind transition and will-change lists.",
    },
    schema: [],
    messages: {
      list: "Use a comma-separated list of CSS properties without spaces in `{{token}}`.",
      keyword: "Use `{{name}}` on its own in `{{token}}`.",
      property: "Replace `{{name}}` in `{{token}}` with `{{replacement}}`.",
    },
  },
  createOnce(context) {
    return transitionValues(context, ({ node, text }) => {
      for (const match of text.matchAll(list)) {
        const token = match[1]
        if (token === undefined || incomplete(node, token)) {
          continue
        }
        const issue = checkList(utility(node, token))
        if (issue !== undefined) {
          context.report(issue)
        }
      }
    })
  },
})
