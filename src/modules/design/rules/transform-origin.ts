import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { childValue } from "../internal/composition.ts"
import {
  interaction,
  interactionSchema,
  knownClasses,
  sameBranch,
} from "../internal/interaction.ts"

export const transformOrigin: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description: "Require a trigger-relative origin when scaling a popover.",
    },
    schema: interactionSchema,
    messages: {
      triggerOrigin:
        "Set the transform origin to the popover trigger position before scaling.",
    },
  },
  createOnce(context) {
    return interaction(
      context,
      "triggerOrigin",
      (element, contract, report) => {
        const input = element.props.get("popover")
        const popover =
          input === undefined ? undefined : childValue(context, input)
        const native =
          popover?.type === "JSXAttribute" ||
          (popover?.type === "Literal" &&
            (popover.value === true ||
              popover.value === "" ||
              popover.value === "auto" ||
              popover.value === "hint"))
        if (
          !(contract?.triggerOrigin ?? native) ||
          !knownClasses(context, element)
        ) {
          return
        }
        const scale = element.classes.find(
          ({ base, variants }) =>
            !variants.includes("motion-reduce:") &&
            /^(?:scale(?:-[xy])?-(?!100$|none$)|zoom-(?:in|out))/u.test(base)
        )
        if (!scale) {
          return
        }
        const origin = element.classes.find(
          ({ node, base, variants }) =>
            sameBranch(scale.node, node) &&
            (variants === "" || variants === scale.variants) &&
            /^(?:origin-|\[transform-origin:)/u.test(base)
        )
        if (
          !origin ||
          /^(?:origin-center|origin-\[center\]|\[transform-origin:center\])$/u.test(
            origin.base
          )
        ) {
          report({
            node: origin?.node ?? scale.node,
            messageId: "triggerOrigin",
          })
        }
      },
      true
    )
  },
})
