import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import {
  interaction,
  interactionSchema,
  knownClasses,
  enabled,
  isAction,
} from "../internal/interaction.ts"

export const pointerCursor: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: { description: "Require the configured cursor on enabled controls." },
    schema: interactionSchema,
    messages: {
      blocked:
        "Remove `cursor-not-allowed` from the enabled control or scope it to the disabled state.",
      cursor: "Use `cursor-{{cursor}}` for the enabled state of this control.",
    },
  },
  createOnce(context) {
    return interaction(
      context,
      "cursor",
      (element, contract, report) => {
        if (
          (contract === undefined && !isAction(context, element)) ||
          !enabled(context, element) ||
          !knownClasses(context, element)
        ) {
          return
        }
        const cursor = contract?.cursor
        const cursors = element.classes.filter(
          ({ base, variants }) =>
            (variants === "" ||
              variants === "enabled:" ||
              variants === "hover:") &&
            base.startsWith("cursor-")
        )
        if (cursor === undefined) {
          const blocked = cursors.find(
            (item) => item.base === "cursor-not-allowed"
          )
          if (
            blocked &&
            !element.classes.some((item) => item.base === "pointer-events-none")
          ) {
            report({ node: blocked.node, messageId: "blocked" })
          }
          return
        }
        const explicit = cursors.find(
          ({ base }) => base !== `cursor-${cursor}` && !base.includes("[")
        )
        if (explicit || cursors.length === 0) {
          report({
            node: explicit?.node ?? element.node,
            messageId: "cursor",
            data: { cursor },
          })
        }
      },
      true
    )
  },
})
