import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import {
  compositionSchema,
  forComposition,
  matches,
} from "../internal/composition.ts"

export const requireParent: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require configured component parts to appear under their owning parent.",
    },
    schema: compositionSchema,
    messages: {
      parent: "Place `{{name}}` inside `{{parent}}` from `{{from}}`.",
    },
  },
  createOnce(context) {
    return forComposition(context, (element, contract) => {
      const required = contract?.parent
      if (required === undefined) {
        return
      }
      for (
        let owner = element.parent;
        owner !== undefined;
        owner = owner.parent
      ) {
        if (matches(owner, required)) {
          return
        }
      }
      context.report({
        node: element.node,
        messageId: "parent",
        data: { name: element.tag, parent: required.name, from: required.from },
      })
    })
  },
})
