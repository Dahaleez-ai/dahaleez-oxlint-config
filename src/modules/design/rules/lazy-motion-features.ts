import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import { ancestors, staticString } from "../../../lib/ast.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { intrinsicTag } from "../../react/internal/jsx.ts"
import {
  explicitProps,
  forMotion,
  motionExport,
  motionHandler,
} from "../internal/motion-jsx.ts"

const animationOnly = (context: Context, element: ESTree.Node): boolean => {
  for (const parent of ancestors(element)) {
    if (parent.type === "JSXElement") {
      const opening = parent.openingElement
      if (intrinsicTag(opening) !== undefined) {
        continue
      }
      if (motionExport(context, opening.name) !== "LazyMotion") {
        return false
      }
      const features = explicitProps(opening)?.get("features")
      return (
        features !== undefined &&
        motionExport(context, features) === "domAnimation"
      )
    }
    if (
      parent.type !== "JSXFragment" &&
      parent.type !== "JSXExpressionContainer" &&
      parent.type !== "ConditionalExpression" &&
      parent.type !== "LogicalExpression"
    ) {
      return false
    }
  }
  return false
}

const requiresMax = (
  context: Context,
  prop: string,
  input: ESTree.Node
): boolean => {
  const value = resolveConst(context, input)
  if (prop === "drag" || prop === "layout" || prop === "layoutId") {
    return (
      value.type === "JSXAttribute" ||
      (value.type === "Literal" && value.value === true) ||
      Boolean(staticString(value))
    )
  }
  return (
    /^onPan(?:Start|End|SessionStart)?$/u.test(prop) &&
    motionHandler(context, value)
  )
}

export const lazyMotionFeatures: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a Motion feature bundle supporting layout, drag and pan on lazy elements.",
    },
    schema: [],
    messages: {
      bundle:
        "Use `domMax` for `{{prop}}` on this lazy Motion element. `domAnimation` omits this feature.",
    },
  },
  createOnce(context) {
    return forMotion(context, ({ factory, opening, props }) => {
      if (factory !== "m") {
        return
      }
      for (const [prop, node] of props) {
        if (
          requiresMax(context, prop, node) &&
          animationOnly(context, opening.parent)
        ) {
          context.report({ node, messageId: "bundle", data: { prop } })
          return
        }
      }
    })
  },
})
