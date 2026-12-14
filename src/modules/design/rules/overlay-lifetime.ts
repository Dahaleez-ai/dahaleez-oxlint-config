import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { ancestors, contains, isFunctionNode } from "../../../lib/ast.ts"
import { blank, branches } from "../internal/composition-branches.ts"
import { compositionSchema, forComposition } from "../internal/composition.ts"

export const overlayLifetime: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep persistent overlays mounted while their open prop changes.",
    },
    schema: compositionSchema,
    messages: {
      mount:
        "Keep `{{name}}` mounted and let its `open` prop control visibility.",
    },
  },
  createOnce(context) {
    return forComposition(context, (element, contract) => {
      const open = element.props.get("open")
      if (
        contract?.persistent !== true ||
        element.opaque ||
        open === undefined
      ) {
        return
      }
      for (const node of ancestors(element.node)) {
        if (isFunctionNode(node)) {
          break
        }
        const pair = branches(context, node, open)
        if (
          pair !== undefined &&
          pair.on !== null &&
          contains(pair.on, element.node) &&
          (pair.off === null || blank(context, pair.off))
        ) {
          context.report({
            node: element.node,
            messageId: "mount",
            data: { name: element.tag },
          })
          return
        }
      }
    })
  },
})
