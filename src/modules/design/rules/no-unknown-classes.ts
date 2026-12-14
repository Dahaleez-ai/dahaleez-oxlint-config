import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { isPlainObject } from "../../../lib/decode.ts"
import { stringListOption } from "../../../lib/options.ts"
import { externalClasses } from "../internal/stylesheet-files.ts"
import { themeUtilities, tokenSchema } from "../internal/theme-utilities.ts"
import { namedFamilies, unknownName } from "../internal/token-kinds.ts"
import type { Family } from "../internal/token-kinds.ts"

export const noUnknownClasses: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Check complete class names and variants against the project's Tailwind CSS theme.",
    },
    schema: tokenSchema,
    messages: {
      unknown:
        "`{{token}}` generates no CSS. Use a utility defined by the project theme or declare an external class in tokens.allow.",
      spelling: "`{{token}}` generates no CSS. Did you mean `{{replacement}}`?",
      theme:
        "Unable to load the configured CSS theme. Check tokens.theme and its imports. {{reason}}",
    },
  },
  createOnce(context) {
    let allowed: ReadonlySet<string> = new Set()
    let families: ReadonlyArray<Family> = []
    let mapped: ReadonlySet<string> = new Set()
    let explicit = false
    let external: ReadonlySet<string> | undefined
    return themeUtilities(
      context,
      ({ node, base, token, kind }, match) => {
        if (
          match?.known !== false ||
          kind !== undefined ||
          allowed.has(token) ||
          allowed.has(base) ||
          mapped.has(base) ||
          unknownName(families, base)
        ) {
          return undefined
        }
        external ??= externalClasses(
          context,
          stringListOption(context, "stylesheets") ?? []
        )
        if (external.has(token)) {
          return undefined
        }
        return match.suggestion === undefined
          ? { node, messageId: "unknown", data: { token } }
          : {
              node,
              messageId: "spelling",
              data: { token, replacement: match.suggestion },
            }
      },
      () => {
        external = undefined
        const [option] = context.options
        const input = isPlainObject(option) ? option : {}
        explicit = "theme" in input && typeof input["theme"] === "string"
        allowed = new Set(stringListOption(context, "allow"))
        families = namedFamilies(
          "families" in input ? input["families"] : undefined
        )
        mapped = new Set(
          "replace" in input && isPlainObject(input["replace"])
            ? Object.keys(input["replace"])
            : []
        )
        return !("theme" in input && input["theme"] === false)
      },
      (reason) => {
        if (explicit) {
          context.report({
            node: context.sourceCode.ast,
            messageId: "theme",
            data: { reason },
          })
        }
      }
    )
  },
})
