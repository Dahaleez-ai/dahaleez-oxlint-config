import type { Context, ESTree } from "@oxlint/plugins"

import {
  contains,
  isFunctionNode,
  memberPropertyName,
  unwrapExpression,
} from "../../../lib/ast.ts"
import type { FunctionNode } from "../../../lib/ast.ts"
import { isUnshadowedGlobal } from "../../../lib/scope.ts"
import { constValue } from "./scope.ts"
import type { NamedNode } from "./scope.ts"

export const NONDETERMINISTIC_MEMBERS: ReadonlyMap<
  string,
  ReadonlySet<string>
> = new Map([
  ["Math", new Set(["random"])],
  ["Date", new Set(["now"])],
  ["performance", new Set(["now"])],
  ["crypto", new Set(["randomUUID", "getRandomValues"])],
])

/** Follow a single direct local wrapper without guessing what arbitrary helpers do. */
export const wrappedSource = (
  context: Context,
  callee: NamedNode,
  fn: FunctionNode
): string | undefined => {
  const wrapper = constValue(context, callee)
  if (
    !isFunctionNode(wrapper) ||
    wrapper.generator ||
    wrapper.async ||
    contains(fn, wrapper)
  ) {
    return undefined
  }
  const { body } = wrapper
  let result: ESTree.Node | null | undefined = body
  if (
    body?.type === "BlockStatement" &&
    body.body.length === 1 &&
    body.body[0]?.type === "ReturnStatement"
  ) {
    result = body.body[0].argument
  }
  if (result?.type !== "CallExpression") {
    return undefined
  }
  const direct = unwrapExpression(result.callee)
  if (
    direct.type !== "MemberExpression" ||
    direct.object.type !== "Identifier" ||
    !isUnshadowedGlobal(context, direct.object)
  ) {
    return undefined
  }
  const member = memberPropertyName(direct)
  const owner = direct.object.name
  return member !== undefined &&
    NONDETERMINISTIC_MEMBERS.get(owner)?.has(member) === true
    ? `${owner}.${member}`
    : undefined
}
