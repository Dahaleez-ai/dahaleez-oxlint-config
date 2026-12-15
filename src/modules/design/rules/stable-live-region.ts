import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import { exposure, live } from "../internal/a11y-visibility.ts"
import { blank } from "../internal/composition-branches.ts"
import { childValue, propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"

const conditional = (context: Context, node: ESTree.Node): boolean => {
  const { parent } = node
  if (
    parent?.type === "LogicalExpression" &&
    parent.operator === "&&" &&
    parent.right === node
  ) {
    return childValue(context, parent.left).type !== "Literal"
  }
  if (
    parent?.type !== "ConditionalExpression" ||
    parent.test === node ||
    childValue(context, parent.test).type === "Literal"
  ) {
    return false
  }
  return blank(
    context,
    parent.consequent === node ? parent.alternate : parent.consequent
  )
}

export const stableLiveRegion: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep populated polite live regions mounted while their message changes.",
    },
    schema: [],
    messages: {
      mount:
        "Keep this polite live region mounted and conditionally render its message inside it.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      if (
        live(context, element) === "polite" &&
        propText(context, element, "role") !== "alert" &&
        element.children.some((child) => !blank(context, child)) &&
        conditional(context, element.node) &&
        exposure(context, element) === "visible"
      ) {
        context.report({ node: element.node, messageId: "mount" })
      }
    })
  },
})
