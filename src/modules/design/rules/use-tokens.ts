import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { stringListOption } from "../../../lib/options.ts"
import { utilities } from "../internal/utilities.ts"

const PALETTE =
  /^(?:bg|text|decoration|placeholder|border(?:-[xysetblr])?|divide|outline|ring(?:-offset)?|shadow|inset-shadow|inset-ring|accent|caret|fill|stroke|from|via|to)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|[1-9]00|950))(?:\/.+)?$/u

const RAW_COLOR =
  /^(?:[\w-]+-)?\[(?:[\w-]+:)?(?:#[\da-f]{3,8}|(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color)\(.+\))\](?:\/.+)?$/iu

const OFF_SCALE =
  /^-?(?:[mp][xystberl]?|space-[xy]|gap(?:-[xy])?|inset(?:-[xy])?|start|end|top|right|bottom|left|(?:min-|max-)?[wh]|size|basis|rounded(?:-[a-z]+)?|border(?:-[a-z]+)?|text|leading|tracking|shadow|ring(?:-offset)?|outline(?:-offset)?|duration|delay|z|opacity|translate-[xy])-\[-?(?:\d*\.)?\d+(?:px|r?em|ms|s|%|v[hw]|dv[hw]|ch)?\](?:\/.+)?$/u

export const useTokens: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Use project tokens for palette colors, literal CSS colors and arbitrary numeric utilities.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          allow: { type: "array", items: { type: "string" } },
          replace: { type: "object", additionalProperties: { type: "string" } },
        },
      },
    ],
    messages: {
      replace:
        "Replace `{{token}}` with the project's `{{replacement}}` utility.",
      color:
        "Replace `{{token}}` with a semantic color utility from the project theme.",
      scale:
        "Replace `{{token}}` with an existing scale utility or define a reusable theme token.",
    },
  },
  createOnce(context) {
    const replacements = new Map<string, string>()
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
        return undefined
      },
      () => {
        allowed = new Set(stringListOption(context, "allow"))
        replacements.clear()
        const [options] = context.options
        const replace =
          typeof options === "object" &&
          options !== null &&
          !Array.isArray(options)
            ? options["replace"]
            : undefined
        if (
          typeof replace === "object" &&
          replace !== null &&
          !Array.isArray(replace)
        ) {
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
