import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { ancestors, isFunctionNode } from "../../../lib/ast.ts"
import { exposure } from "../internal/a11y-visibility.ts"
import { blank } from "../internal/composition-branches.ts"
import { inspectable, nativeTag } from "../internal/composition-view.ts"
import { propText } from "../internal/composition.ts"
import { descendants, forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"

const exposed = (context: Context, element: UiElement): boolean => {
  if (!nativeTag(element) || exposure(context, element) !== "visible") {
    return false
  }
  for (const node of ancestors(element.node)) {
    if (isFunctionNode(node)) {
      break
    }
    if (node.type === "JSXAttribute") {
      return false
    }
  }
  return true
}

export const imageNeedsName: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Give visible elements with explicit image or graphic roles an accessible name.",
    },
    schema: [],
    messages: {
      name: "Name this graphic with aria-label, aria-labelledby or a title. Hide decorative graphics from assistive technology.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      if (
        !element.props.has("role") ||
        /^(?:img|area|input|object)$/u.test(element.tag) ||
        !/^(?:img|image|graphics-symbol|graphics-document)$/u.test(
          propText(context, element, "role") ?? ""
        ) ||
        !exposed(context, element) ||
        [
          "aria-label",
          "aria-labelledby",
          "ariaLabel",
          "ariaLabelledBy",
          "title",
        ].some((key) => {
          const value = element.props.get(key)
          return (
            value !== undefined &&
            value.type !== "JSXAttribute" &&
            !blank(context, value)
          )
        })
      ) {
        return
      }
      const children = descendants(element)
      if (
        inspectable(context, element, children) &&
        !children.some(
          (child) =>
            child.tag === "title" &&
            child.children.some((node) => !blank(context, node))
        )
      ) {
        context.report({ node: element.node, messageId: "name" })
      }
    })
  },
})
