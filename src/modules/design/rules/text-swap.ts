import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { swap, swapMotion } from "../internal/interaction-swap.ts"
import {
  interaction,
  interactionSchema,
  knownClasses,
} from "../internal/interaction.ts"

export const textSwap: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Keep changing action labels stable with reserved space or a motion-aware transition.",
    },
    schema: interactionSchema,
    messages: {
      textSwap:
        "Reserve a stable width for both labels or use a motion-safe transition.",
    },
  },
  createOnce(context) {
    return interaction(context, "textSwap", (element, contract, report) => {
      if (
        contract?.textSwap !== true ||
        !knownClasses(context, element) ||
        swapMotion(element) ||
        element.classes.some(
          ({ base, variants }) =>
            variants === "" &&
            /^(?:w|size|min-w)-(?!auto$|fit$|min$|max$|0$).+/u.test(base)
        )
      ) {
        return
      }
      const node = swap(context, element, "label", contract)
      if (node) {
        report({ node, messageId: "textSwap" })
      }
    })
  },
})
