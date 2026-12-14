import type { Context, ESTree } from "@oxlint/plugins"

import { calleePath, staticString } from "../../../lib/ast.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"
import { childValue } from "./composition.ts"

/** Whether the test agrees with a controlled prop, allowing a direct negation. */
const polarity = (
  context: Context,
  test: ESTree.Node,
  control: ESTree.Node
): boolean | undefined => {
  const guard = childValue(context, test)
  const value = childValue(context, control)
  const negated = guard.type === "UnaryExpression" && guard.operator === "!"
  const target = value.type === "UnaryExpression" && value.operator === "!"
  const left = calleePath(negated ? childValue(context, guard.argument) : guard)
  const right = calleePath(target ? childValue(context, value.argument) : value)
  return left !== undefined &&
    left.length === right?.length &&
    left.every((part, index) => part === right[index])
    ? negated === target
    : undefined
}

export const blank = (context: Context, input: ESTree.Node): boolean => {
  const value = childValue(context, input)
  if (value.type === "JSXFragment" && value === input) {
    return value.children.every((child) => blank(context, child))
  }
  if (value.type === "JSXText") {
    return value.value.trim() === ""
  }
  return (
    value.type === "JSXEmptyExpression" ||
    isGlobalNamed(context, value, "undefined") ||
    (value.type === "Literal" &&
      (value.value === null || typeof value.value === "boolean")) ||
    staticString(value)?.trim() === ""
  )
}

interface Branches {
  readonly on: ESTree.Node | null
  readonly off: ESTree.Node | null
}

/** null denotes a short circuit rendering nothing. */
export const branches = (
  context: Context,
  node: ESTree.Node,
  control: ESTree.Node
): Branches | undefined => {
  if (node.type === "ConditionalExpression") {
    const same = polarity(context, node.test, control)
    if (same === undefined) {
      return undefined
    }
    return same
      ? { on: node.consequent, off: node.alternate }
      : { on: node.alternate, off: node.consequent }
  }
  if (node.type === "LogicalExpression" && node.operator === "&&") {
    const same = polarity(context, node.left, control)
    if (same === undefined) {
      return undefined
    }
    return same ? { on: node.right, off: null } : { on: null, off: node.right }
  }
  return undefined
}
