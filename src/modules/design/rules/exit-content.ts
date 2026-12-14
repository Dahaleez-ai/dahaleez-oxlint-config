import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { blank, branches } from "../internal/composition-branches.ts"
import {
  childValue,
  compositionSchema,
  forComposition,
} from "../internal/composition.ts"

export const exitContent: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Retain configured overlay content through its exit transition.",
    },
    schema: compositionSchema,
    messages: {
      retain: "Keep this content mounted until `{{name}}` finishes exiting.",
    },
  },
  createOnce(context) {
    return forComposition(context, (element, contract) => {
      const open = element.props.get("open")
      if (
        contract?.retainOnExit !== true ||
        element.opaque ||
        open === undefined
      ) {
        return
      }
      for (const child of element.children) {
        const pair = branches(context, childValue(context, child), open)
        if (
          pair !== undefined &&
          pair.on !== null &&
          !blank(context, pair.on) &&
          (pair.off === null || blank(context, pair.off))
        ) {
          context.report({
            node: child,
            messageId: "retain",
            data: { name: element.tag },
          })
        }
      }
    })
  },
})
