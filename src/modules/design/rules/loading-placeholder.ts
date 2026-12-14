import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { contains } from "../../../lib/ast.ts"
import { blank, branches } from "../internal/composition-branches.ts"
import {
  childValue,
  compositionSchema,
  forComposition,
  matches,
} from "../internal/composition.ts"
import { descendants } from "../internal/elements.ts"

export const loadingPlaceholder: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require the configured placeholder in an initial loading branch.",
    },
    schema: compositionSchema,
    messages: {
      placeholder: "Render `{{name}}` from `{{from}}` while this view loads.",
    },
  },
  createOnce(context) {
    return forComposition(context, (element, contract) => {
      const placeholder = contract?.loadingPlaceholder
      const loading = element.props.get("loading")
      if (
        placeholder === undefined ||
        element.opaque ||
        loading === undefined
      ) {
        return
      }
      const children = element.children.filter(
        (child) => !blank(context, child)
      )
      const [child] = children
      if (children.length !== 1 || child === undefined) {
        return
      }
      const pair = branches(context, childValue(context, child), loading)
      if (pair === undefined) {
        return
      }
      if (pair.off === null || blank(context, pair.off)) {
        return
      }
      const branch = pair.on
      if (branch !== null && !blank(context, branch)) {
        const items = descendants(element).filter((item) =>
          contains(branch, item.node)
        )
        if (
          items.length === 0 ||
          items.some(
            (item) =>
              matches(item, placeholder) || item.opaque || item.tag === ""
          )
        ) {
          return
        }
      }
      context.report({
        node: branch ?? child,
        messageId: "placeholder",
        data: { name: placeholder.name, from: placeholder.from },
      })
    })
  },
})
