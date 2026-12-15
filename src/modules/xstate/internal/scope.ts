import type { Context, ESTree } from "@oxlint/plugins"

import { unwrapExpression } from "../../../lib/ast.ts"
import { constValue as initializer, variableOf } from "../../../lib/scope.ts"

export type NamedNode = ESTree.Node & { readonly name: string }

export const bindsTo = (
  context: Context,
  identifier: NamedNode,
  binding: ESTree.Node
): boolean =>
  variableOf(context, identifier)?.defs.some(
    (definition) => definition.name === binding
  ) ?? false

/** Resolve a local constant or function declaration, including TypeScript wrappers. */
export const constValue = (
  context: Context,
  node: ESTree.Node
): ESTree.Node => {
  const value = unwrapExpression(initializer(context, unwrapExpression(node)))
  if (value.type !== "Identifier") {
    return value
  }
  const [definition, ...rest] = variableOf(context, value)?.defs ?? []
  return rest.length === 0 && definition?.node.type === "FunctionDeclaration"
    ? definition.node
    : value
}
