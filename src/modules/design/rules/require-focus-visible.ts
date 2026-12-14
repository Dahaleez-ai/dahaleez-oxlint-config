import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import {
  interaction,
  interactionSchema,
  knownClasses,
  isButton,
  sameBranch,
} from "../internal/interaction.ts"

const indicator = /^(?:ring(?:-[1-9]\d*)?|outline-[1-9]\d*)$/u

export const requireFocusVisible: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require keyboard-specific focus rings on buttons and configured controls.",
    },
    schema: interactionSchema,
    messages: {
      focusVisible:
        "Replace `{{token}}` with `{{replacement}}` to show the ring on keyboard focus.",
    },
  },
  createOnce(context) {
    return interaction(
      context,
      "focusVisible",
      (element, contract, report) => {
        if (
          !(contract?.focusVisible ?? isButton(context, element)) ||
          !knownClasses(context, element)
        ) {
          return
        }
        const ring = element.classes.find(
          ({ node, base, variants }) =>
            variants.split(":").includes("focus") &&
            indicator.test(base) &&
            !element.classes.some(
              (item) =>
                indicator.test(item.base) &&
                sameBranch(node, item.node) &&
                (item.variants === "focus-visible:" ||
                  item.variants ===
                    variants.replace(/(^|:)focus:/u, "$1focus-visible:"))
            )
        )
        if (ring !== undefined) {
          report({
            node: ring.node,
            messageId: "focusVisible",
            data: {
              token: ring.token,
              replacement: ring.token.replace(
                /(^|:)focus:/u,
                "$1focus-visible:"
              ),
            },
          })
        }
      },
      true
    )
  },
})
