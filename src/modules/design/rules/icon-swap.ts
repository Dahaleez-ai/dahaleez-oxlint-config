import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { swap, swapMotion } from "../internal/interaction-swap.ts"
import {
  interaction,
  interactionSchema,
  knownClasses,
} from "../internal/interaction.ts"

export const iconSwap: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require a motion-aware transition when a configured control switches icons.",
    },
    schema: interactionSchema,
    messages: {
      iconSwap:
        "Use a motion-safe opacity or transform transition for this icon change.",
    },
  },
  createOnce(context) {
    return interaction(context, "iconSwap", (element, contract, report) => {
      if (
        contract?.iconSwap !== true ||
        !knownClasses(context, element) ||
        swapMotion(element)
      ) {
        return
      }
      const node = swap(context, element, "icon", contract)
      if (node) {
        report({ node, messageId: "iconSwap" })
      }
    })
  },
})
