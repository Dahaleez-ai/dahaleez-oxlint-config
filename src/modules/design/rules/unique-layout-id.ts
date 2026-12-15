import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import {
  ancestors,
  isFunctionNode,
  memberName,
  returnedExpression,
  staticString,
} from "../../../lib/ast.ts"
import { isKnownArray } from "../../../lib/known-arrays.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { intrinsicTag } from "../../react/internal/jsx.ts"
import { forMotion } from "../internal/motion-jsx.ts"

const repeated = (context: Context, element: ESTree.Node): boolean => {
  let root: ESTree.Node = element
  for (const parent of ancestors(element)) {
    if (parent.type === "JSXElement" || parent.type === "JSXFragment") {
      if (
        parent.type === "JSXElement" &&
        intrinsicTag(parent.openingElement) === undefined
      ) {
        return false
      }
      root = parent
    } else if (isFunctionNode(parent)) {
      const call = parent.parent
      if (
        returnedExpression(parent) !== root ||
        call.type !== "CallExpression" ||
        call.arguments[0] !== parent ||
        ![
          "ExpressionStatement",
          "JSXExpressionContainer",
          "ArrowFunctionExpression",
          "ReturnStatement",
        ].includes(call.parent.type) ||
        call.callee.type !== "MemberExpression" ||
        memberName(call.callee) !== "map"
      ) {
        return false
      }
      const receiver = call.callee.object
      const value = resolveConst(context, receiver)
      if (value.type === "ArrayExpression") {
        return (
          value.elements.filter(
            (item) => item !== null && item.type !== "SpreadElement"
          ).length > 1
        )
      }
      return isKnownArray(context, receiver)
    } else if (
      parent.type !== "ReturnStatement" &&
      parent.type !== "BlockStatement" &&
      parent.type !== "JSXExpressionContainer" &&
      parent.type !== "TSAsExpression" &&
      parent.type !== "TSSatisfiesExpression"
    ) {
      return false
    }
  }
  return false
}

export const uniqueLayoutId: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Prevent an array map from assigning the same Motion layoutId to every item.",
    },
    schema: [],
    messages: {
      repeated:
        "Give each mapped element a distinct `layoutId` or scope it with a per-item `LayoutGroup`.",
    },
  },
  createOnce(context) {
    return forMotion(context, ({ opening, props }) => {
      const id = props.get("layoutId")
      if (
        id !== undefined &&
        (staticString(resolveConst(context, id)) ?? "") !== "" &&
        repeated(context, opening.parent)
      ) {
        context.report({ node: id, messageId: "repeated" })
      }
    })
  },
})
