import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { interaction, interactionSchema } from "../internal/interaction.ts"

export const interruptibleAnimation: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Prefer interruptible transitions over keyframes on configured surfaces.",
    },
    schema: interactionSchema,
    messages: {
      interruptible:
        "Replace `{{token}}` with a transition or use an interruptible component.",
    },
  },
  createOnce(context) {
    return interaction(
      context,
      "interruptible",
      (element, contract, report) => {
        if (contract?.interruptible !== true) {
          return
        }
        const animation = element.classes.find(({ base }) =>
          /^(?:animate-(?!none$)|\[animation(?:-name)?:(?!none\]))/u.test(base)
        )
        if (animation) {
          report({
            node: animation.node,
            messageId: "interruptible",
            data: { token: animation.token },
          })
        }
      }
    )
  },
})
