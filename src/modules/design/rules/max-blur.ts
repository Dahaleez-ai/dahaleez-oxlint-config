import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { interactionLimit } from "../internal/interaction.ts"
import { utilities } from "../internal/utilities.ts"

const sizes = new Map([
  ["xs", 4],
  ["sm", 8],
  ["md", 12],
  ["lg", 16],
  ["xl", 24],
  ["2xl", 40],
  ["3xl", 64],
])

const blurPx = (base: string): number | undefined => {
  const size = /^(?:backdrop-)?blur-(.+)$/u.exec(base)?.[1]
  const filter =
    /^\[(?:backdrop-)?filter:blur\(((?:\d*\.)?\d+)(px|rem)\)\]$/u.exec(base)
  if (filter !== null) {
    return Number(filter[1]) * (filter[2] === "rem" ? 16 : 1)
  }
  if (size === undefined) {
    return undefined
  }
  const value = /^\[((?:\d*\.)?\d+)(px|rem)\]$/u.exec(size)
  return value === null
    ? sizes.get(size)
    : Number(value[1]) * (value[2] === "rem" ? 16 : 1)
}

export const maxBlur: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "Limit filter and backdrop blur to the project budget.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: { maxPx: { type: "number", minimum: 0 } },
      },
    ],
    messages: { blur: "Reduce `{{token}}` to a blur of {{limit}}px or less." },
  },
  createOnce(context) {
    let limit = 20
    return utilities(
      context,
      ({ node, token, base }) => {
        const px = blurPx(base)
        return px !== undefined && px > limit
          ? { node, messageId: "blur", data: { token, limit } }
          : undefined
      },
      () => {
        limit = interactionLimit(context, "maxPx", 20)
        return (
          context.sourceCode.text.includes("blur") || mayImportClasses(context)
        )
      }
    )
  },
})
