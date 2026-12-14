import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { isPlainObject } from "../../../lib/decode.ts"
import { stringListOption } from "../../../lib/options.ts"
import { themeUtilities, tokenSchema } from "../internal/theme-utilities.ts"
import { namedFamilies, unknownName } from "../internal/token-kinds.ts"
import type { Family } from "../internal/token-kinds.ts"

export const useTokens: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Use project tokens for colors, numeric scales and configured utility families.",
    },
    schema: tokenSchema,
    messages: {
      replace:
        "Replace `{{token}}` with the project's `{{replacement}}` utility.",
      nearby:
        "Replace `{{token}}` with a semantic color. The project theme has a similar color in `{{replacement}}`.",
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
    return themeUtilities(
      context,
      ({ node, token, base, kind }, match) => {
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
        if (kind !== undefined && match?.suggestion !== undefined) {
          return {
            node,
            messageId: kind === "color" ? "nearby" : "replace",
            data: { token, replacement: match.suggestion },
          }
        }
        if (kind === "color") {
          return { node, messageId: "color", data: { token } }
        }
        if (kind === "scale") {
          return { node, messageId: "scale", data: { token } }
        }
        if (families.length > 0 && unknownName(families, base)) {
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
