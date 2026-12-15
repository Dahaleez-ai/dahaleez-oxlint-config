import type { Context, ESTree } from "@oxlint/plugins"

import { propertyNamed, unwrapExpression } from "../../../lib/ast.ts"
import { argumentField } from "./args.ts"
import type { FunctionArgs } from "./args.ts"
import { hasSpread } from "./ast.ts"
import { constValue } from "./scope.ts"

export interface Rejection {
  readonly node: ESTree.ObjectExpression | ESTree.CallExpression
  readonly reasons: ESTree.Node | undefined
}

/** Only the transition's reject binding has XState semantics. */
export const rejectionOf = (
  context: Context,
  result: ESTree.Node,
  args: FunctionArgs
): Rejection | undefined => {
  const node = constValue(context, result)
  if (node.type === "ObjectExpression") {
    const reject = propertyNamed(node, "reject")
    return reject === undefined ? undefined : { node, reasons: reject.value }
  }
  if (
    node.type !== "CallExpression" ||
    argumentField(context, constValue(context, node.callee), args) !== "reject"
  ) {
    return undefined
  }
  return { node, reasons: node.arguments[0] }
}

const invalidReason = (
  context: Context,
  reason: ESTree.Node | null
): boolean => {
  if (reason === null) {
    return true
  }
  const value = constValue(context, reason)
  if (value.type !== "ObjectExpression") {
    return value.type === "Literal" || value.type === "ArrayExpression"
  }
  const type = propertyNamed(value, "type")
  if (type === undefined) {
    return !hasSpread(value)
  }
  const name = unwrapExpression(type.value)
  return name.type === "Literal" && typeof name.value !== "string"
}

/** Dynamic arrays and payloads need runtime validation. */
export const invalidReasons = (
  context: Context,
  reasons: ESTree.Node | undefined
): boolean => {
  if (reasons === undefined) {
    return true
  }
  const value = constValue(context, reasons)
  if (value.type === "ArrayExpression") {
    return (
      value.elements.length === 0 ||
      value.elements.some((reason) => invalidReason(context, reason))
    )
  }
  return (
    value.type === "ObjectExpression" ||
    value.type === "Literal" ||
    value.type === "TemplateLiteral"
  )
}
