import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { isPlainObject } from "../../../lib/decode.ts"
import { stringListOption } from "../../../lib/options.ts"
import { utilities } from "../internal/utilities.ts"

const PALETTE =
  /^(?:bg|text|decoration|placeholder|border(?:-[xysetblr])?|divide|outline|ring(?:-offset)?|shadow|inset-shadow|inset-ring|accent|caret|fill|stroke|from|via|to)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|[1-9]00|950))(?:\/.+)?$/u

const RAW_COLOR =
  /^(?:[\w-]+-)?\[(?:[\w-]+:)?(?:#[\da-f]{3,8}|(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color)\(.+\))\](?:\/.+)?$/iu

const OFF_SCALE =
  /^-?(?:[mp][xystberl]?|space-[xy]|gap(?:-[xy])?|inset(?:-[xy])?|start|end|top|right|bottom|left|(?:min-|max-)?[wh]|size|basis|rounded(?:-[a-z]+)?|border(?:-[a-z]+)?|text|leading|tracking|shadow|ring(?:-offset)?|outline(?:-offset)?|duration|delay|z|opacity|translate-[xy])-\[-?(?:\d*\.)?\d+(?:px|r?em|ms|s|%|v[hw]|dv[hw]|ch)?\](?:\/.+)?$/u

interface Family {
  readonly prefix: string
  readonly names: ReadonlySet<string>
}

const namedFamilies = (value: unknown): ReadonlyArray<Family> => {
  if (!isPlainObject(value)) {
    return []
  }
  return Object.entries(value)
    .flatMap(([key, names]) =>
      /^[a-z][\w-]*$/u.test(key) &&
      Array.isArray(names) &&
      names.every((name) => typeof name === "string")
        ? [{ prefix: `${key}-`, names: new Set<string>(names) }]
        : []
    )
    .toSorted((a, b) => b.prefix.length - a.prefix.length)
}

const incomplete = (node: ESTree.Node, token: string): boolean => {
  if (
    node.type === "TemplateElement" &&
    node.parent.type === "TemplateLiteral"
  ) {
    const text = node.value.cooked ?? node.value.raw
    return (
      (!node.tail && text.endsWith(token)) ||
      (node.parent.quasis[0] !== node && text.startsWith(token))
    )
  }
  return (
    node.parent?.type === "BinaryExpression" && node.parent.operator === "+"
  )
}

const unknownName = (
  families: ReadonlyArray<Family>,
  base: string
): boolean => {
  const name = base.replace(/^-/u, "").split("/", 1)[0] ?? ""
  const family = families.find(({ prefix }) => name.startsWith(prefix))
  if (family === undefined) {
    return false
  }
  const suffix = name.slice(family.prefix.length)
  return (
    /^[\w-]+$/u.test(suffix) &&
    /[a-z_]/iu.test(suffix) &&
    !suffix.endsWith("-") &&
    !family.names.has(suffix)
  )
}

export const useTokens: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Use project tokens for colors, numeric scales and configured utility families.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          allow: { type: "array", items: { type: "string" } },
          families: {
            type: "object",
            additionalProperties: { type: "array", items: { type: "string" } },
          },
          replace: { type: "object", additionalProperties: { type: "string" } },
        },
      },
    ],
    messages: {
      replace:
        "Replace `{{token}}` with the project's `{{replacement}}` utility.",
      color:
        "Replace `{{token}}` with a semantic color utility from the project theme.",
      unknown:
        "Replace `{{token}}` with a utility from the configured family or update its inventory.",
      scale:
        "Replace `{{token}}` with an existing scale utility or define a reusable theme token.",
    },
  },
  createOnce(context) {
    const replacements = new Map<string, string>()
    let families: ReadonlyArray<Family> = []
    let allowed: ReadonlySet<string> = new Set()
    return utilities(
      context,
      ({ node, token, base }) => {
        if (allowed.has(base) || allowed.has(token)) {
          return undefined
        }
        const replacement = replacements.get(base)
        if (replacement !== undefined) {
          return {
            node,
            messageId: "replace",
            data: {
              token,
              replacement: token.replace(base, () => replacement),
            },
          }
        }
        if (PALETTE.test(base) || RAW_COLOR.test(base)) {
          return { node, messageId: "color", data: { token } }
        }
        if (OFF_SCALE.test(base)) {
          return { node, messageId: "scale", data: { token } }
        }
        if (
          families.length > 0 &&
          unknownName(families, base) &&
          !incomplete(node, token)
        ) {
          return { node, messageId: "unknown", data: { token } }
        }
        return undefined
      },
      () => {
        allowed = new Set(stringListOption(context, "allow"))
        replacements.clear()
        const [candidate] = context.options
        const options =
          typeof candidate === "object" &&
          candidate !== null &&
          !Array.isArray(candidate)
            ? candidate
            : undefined
        families = namedFamilies(options?.["families"])
        const replace = options?.["replace"]
        if (isPlainObject(replace)) {
          for (const [key, value] of Object.entries(replace)) {
            if (typeof value === "string") {
              replacements.set(key, value)
            }
          }
        }
        return true
      }
    )
  },
})
