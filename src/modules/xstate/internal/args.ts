import type { Context, ESTree } from "@oxlint/plugins"

import {
  keyName,
  memberPropertyName,
  unwrapExpression,
} from "../../../lib/ast.ts"
import type { FunctionNode } from "../../../lib/ast.ts"
import { bindsTo, constValue } from "./scope.ts"

export interface FunctionArgs {
  readonly args: ESTree.Node | undefined
  readonly fields: ReadonlyMap<string, ESTree.Node>
  readonly enq: ESTree.Node | undefined
}

const bindingIdentifier = (pattern: ESTree.Node): ESTree.Node | undefined => {
  if (pattern.type === "Identifier") {
    return pattern
  }
  return pattern.type === "AssignmentPattern" &&
    pattern.left.type === "Identifier"
    ? pattern.left
    : undefined
}

/** The bindings a machine function takes from XState: `(args, enq)` or `({ context, event }, enq)`. */
export const functionArgs = (fn: FunctionNode): FunctionArgs => {
  const [first, second] = fn.params
  const fields = new Map<string, ESTree.Node>()
  if (first?.type === "ObjectPattern") {
    for (const property of first.properties) {
      if (property.type !== "Property") {
        continue
      }
      const name = keyName(property.key, property.computed)
      const binding = bindingIdentifier(property.value)
      if (name !== undefined && binding !== undefined) {
        fields.set(name, binding)
      }
    }
  }
  return {
    args: first === undefined ? undefined : bindingIdentifier(first),
    fields,
    enq: second === undefined ? undefined : bindingIdentifier(second),
  }
}

const refersTo = (
  context: Context,
  node: ESTree.Node,
  binding: ESTree.Node | undefined
): boolean =>
  binding !== undefined &&
  node.type === "Identifier" &&
  bindsTo(context, node, binding)

/** The argument field (`context`, `event`, …) an expression reads from, through `args.context` or a destructured name. */
export const argumentField = (
  context: Context,
  node: ESTree.Node,
  args: FunctionArgs
): string | undefined => {
  let current = unwrapExpression(node)
  let field: string | undefined
  while (current.type === "MemberExpression") {
    field = memberPropertyName(current)
    current = unwrapExpression(current.object)
  }
  if (refersTo(context, current, args.args)) {
    return field
  }
  for (const [name, binding] of args.fields) {
    if (refersTo(context, current, binding)) {
      return name
    }
  }
  return undefined
}

/** `enq(...)` gives "" and `enq.raise(...)` gives "raise"; any other call gives undefined. */
export const enqMethod = (
  context: Context,
  call: ESTree.CallExpression,
  args: FunctionArgs
): string | undefined => {
  const callee = constValue(context, call.callee)
  if (refersTo(context, callee, args.enq)) {
    return ""
  }
  return callee.type === "MemberExpression" &&
    refersTo(context, constValue(context, callee.object), args.enq)
    ? memberPropertyName(callee)
    : undefined
}
