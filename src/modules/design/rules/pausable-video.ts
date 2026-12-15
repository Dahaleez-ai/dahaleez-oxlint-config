import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { ancestors, isFunctionNode } from "../../../lib/ast.ts"
import { exposure, flag } from "../internal/a11y-visibility.ts"
import { propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"
import { uncontrolledAutoplay } from "../internal/layout-media.ts"

const dismissible = (context: Context, element: UiElement): boolean => {
  for (const node of ancestors(element.node)) {
    if (isFunctionNode(node)) {
      break
    }
    if (
      node.type === "ConditionalExpression" ||
      node.type === "LogicalExpression" ||
      node.type === "IfStatement" ||
      node.type === "JSXAttribute"
    ) {
      return true
    }
  }
  const state = exposure(context, element)
  if (state === "hidden" || state === "unknown") {
    return true
  }
  let current: UiElement | undefined = element.parent
  while (current !== undefined) {
    if (
      current.tag === "dialog" ||
      current.tag === "details" ||
      current.props.has("popover") ||
      /^(?:alert)?dialog$/u.test(propText(context, current, "role") ?? "")
    ) {
      return true
    }
    current = current.parent
  }
  return false
}

export const pausableVideo: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Provide a way to pause an autoplaying video that loops.",
    },
    schema: [],
    messages: {
      pause:
        "Enable controls, provide a pause action or stop looping this autoplaying video.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      if (
        !uncontrolledAutoplay(context, element) ||
        flag(context, element, "loop") !== true ||
        Array.from(element.props.keys()).some((key) =>
          /^(?:ref$|id$|on)/iu.test(key)
        ) ||
        dismissible(context, element)
      ) {
        return
      }
      context.report({ node: element.node, messageId: "pause" })
    })
  },
})
