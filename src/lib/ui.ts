import type { Context, ESTree } from "@oxlint/plugins"

import { memberName, staticString, unwrapChain } from "./ast.ts"
import { importOf } from "./imports.ts"
import { variableOf } from "./scope.ts"

/** The conventional Effect UI helper in a view or a standalone render helper. */
export const htmlTag = (
  context: Context,
  node: ESTree.MemberExpression
): string | undefined => {
  const root = unwrapChain(node.object)
  if (root.type !== "Identifier" || root.name !== "h") {
    return undefined
  }
  const definition = variableOf(context, root)?.defs[0]
  if (
    definition !== undefined &&
    definition.type !== "Parameter" &&
    !(
      definition.type === "Variable" &&
      definition.node.type === "VariableDeclarator" &&
      definition.node.init === null
    )
  ) {
    return undefined
  }
  const name = memberName(node)
  return name !== undefined &&
    /^(?:[a-z][a-z0-9]*|svgText|textPath|clipPath|linearGradient|radialGradient|foreignObject)$/u.test(
      name
    )
    ? name
    : undefined
}

const kitCall = (context: Context, call: ESTree.CallExpression): boolean => {
  const callee = unwrapChain(call.callee)
  const root = callee.type === "MemberExpression" ? callee.object : callee
  if (root.type !== "Identifier") {
    return false
  }
  const binding = importOf(context, root)
  return (
    binding !== undefined &&
    !binding.typeOnly &&
    (binding.source === "effect/ui/kit" ||
      binding.source.startsWith("effect/ui/kit/"))
  )
}

/** Walk back through calls like h.button.attr("type", "submit").class(...). */
export const htmlMethod = (
  context: Context,
  call: ESTree.CallExpression
): string | undefined => {
  const callee = unwrapChain(call.callee)
  if (callee.type !== "MemberExpression") {
    return undefined
  }
  let receiver = unwrapChain(callee.object)
  while (receiver.type === "CallExpression") {
    if (kitCall(context, receiver)) {
      return memberName(callee)
    }
    if (receiver.callee.type !== "MemberExpression") {
      return undefined
    }
    receiver = unwrapChain(receiver.callee.object)
  }
  return receiver.type === "MemberExpression" &&
    htmlTag(context, receiver) !== undefined
    ? memberName(callee)
    : undefined
}

export const builderValues = (
  context: Context,
  call: ESTree.CallExpression,
  name: "class" | "style"
): ReadonlyArray<ESTree.Node> => {
  if (call.callee.type !== "MemberExpression") {
    return []
  }
  const method = memberName(call.callee)
  if (method === name && htmlMethod(context, call) === name) {
    return call.arguments
  }
  const [key, value] = call.arguments
  return method === "attr" &&
    key !== undefined &&
    value !== undefined &&
    staticString(key) === name &&
    htmlMethod(context, call) === "attr"
    ? [value]
    : []
}

export const jsxValue = (node: ESTree.JSXAttribute): ESTree.Node | null =>
  node.value?.type === "JSXExpressionContainer"
    ? node.value.expression
    : node.value
