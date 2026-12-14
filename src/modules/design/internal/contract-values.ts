import type { Context, ESTree } from "@oxlint/plugins"

import { keyName, memberName, staticString } from "../../../lib/ast.ts"
import { importOf } from "../../../lib/imports.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { classParts } from "../../tailwind/internal/class-values.ts"
import { isJoiningCall } from "../../tailwind/internal/classes.ts"
import { importedClass } from "../../tailwind/internal/imported-classes.ts"
import type { ComponentContract } from "./components.ts"
import type { Utility } from "./utilities.ts"

const placement =
  /^-?(?:m[xysetrbl]?|self|justify-self|place-self|order|col|row|inset(?:-[xy])?|top|bottom|start|end|left|right|z)-.+$/u

const layout =
  /^(?:block|inline(?:-block|-flex|-grid)?|contents|hidden|flex|grid|grow|shrink|content-(?:normal|center|start|end|between|around|evenly|baseline|stretch)|(?:flex|grow|shrink|basis|grid|auto-cols|auto-rows|gap|space-[xy]|items|justify|place-items|place-content|(?:min-|max-)?[wh]|size)-.+)$/u

const matches = (
  { base, token, variants }: Utility,
  patterns: ReadonlyArray<string> | undefined
): boolean =>
  patterns?.some((pattern) => {
    if (!pattern.endsWith("*")) {
      return (
        pattern === base || pattern === token || pattern === variants + base
      )
    }
    const prefix = pattern.slice(0, -1)
    return (
      base.startsWith(prefix) ||
      token.startsWith(prefix) ||
      (variants + base).startsWith(prefix)
    )
  }) === true

export const permitsUtility = (
  contract: ComponentContract,
  item: Utility
): boolean => {
  if (matches(item, contract.forbidUtilities)) {
    return false
  }
  const { allowClassGroups, allowUtilities } = contract
  if (allowClassGroups === undefined && allowUtilities === undefined) {
    return contract.allowRestyling === true
  }
  return (
    matches(item, allowUtilities) ||
    allowClassGroups?.some((group) =>
      (group === "placement" ? placement : layout).test(item.base)
    ) === true
  )
}

const classBuilder = (
  context: Context,
  node: ESTree.CallExpression
): boolean => {
  if (isJoiningCall(context, node)) {
    return true
  }
  const { callee } = node
  if (callee.type !== "Identifier") {
    return false
  }
  const binding = importOf(context, callee)
  return (
    binding !== undefined &&
    !binding.typeOnly &&
    (binding.imported === "cn" ||
      (binding.source === "tailwind-merge" && binding.imported === "twMerge"))
  )
}

const splitTemplate = (node: ESTree.TemplateLiteral): boolean =>
  node.quasis.some((quasi, index) => {
    const chunk = quasi.value.cooked ?? quasi.value.raw
    return (
      (index > 0 && /^\S/u.test(chunk)) ||
      (!quasi.tail && /\S$/u.test(chunk)) ||
      (index > 0 && !quasi.tail && chunk === "")
    )
  })

const classChildren = (
  context: Context,
  node: ESTree.Node
): ReadonlyArray<ESTree.Node> | undefined => {
  switch (node.type) {
    case "TemplateLiteral":
      return splitTemplate(node)
        ? undefined
        : classParts(context, node, "utilities")
    case "BinaryExpression":
      return node.operator === "+" &&
        (/\s$/u.test(staticString(node.left) ?? "") ||
          /^\s/u.test(staticString(node.right) ?? ""))
        ? [node.left, node.right]
        : undefined
    case "CallExpression":
      if (classBuilder(context, node)) {
        return node.arguments
      }
      return node.callee.type === "MemberExpression" &&
        memberName(node.callee) === "join" &&
        node.arguments[0] !== undefined &&
        staticString(node.arguments[0]) === " "
        ? [node.callee.object]
        : undefined
    case "SpreadElement":
    case "ArrayExpression":
    case "ObjectExpression":
      return classParts(context, node, "utilities")
    case "Literal":
      return typeof node.value === "boolean" ? [] : undefined
    default:
      return undefined
  }
}

const literals = (
  context: Context,
  node: ESTree.Node,
  mode: "class" | "variant"
): ReadonlyArray<string> | undefined => {
  if (node.type === "Literal" && node.value === null) {
    return []
  }
  const text =
    node.type === "TemplateElement"
      ? (node.value.cooked ?? node.value.raw)
      : (staticString(node) ??
        (mode === "class" ? importedClass(context, node) : undefined))
  if (text !== undefined) {
    return mode === "class" ? (text.match(/\S+/gu) ?? []) : [text]
  }
  if (
    mode === "variant" &&
    node.type === "Literal" &&
    (typeof node.value === "boolean" || typeof node.value === "number")
  ) {
    return [String(node.value)]
  }
  return undefined
}

const addObjectKeys = (
  known: Set<string>,
  value: ESTree.ObjectExpression
): void => {
  for (const part of value.properties) {
    if (
      part.type === "Property" &&
      !part.computed &&
      part.key.type === "Identifier"
    ) {
      known.add(part.key.name)
    }
  }
}

/** Resolve a constant map only when no later spread or computed key can mask the requested property. */
export const contractValue = (
  context: Context,
  input: ESTree.Node,
  depth = 0
): ESTree.Node => {
  const node = resolveConst(context, input)
  if (node.type !== "MemberExpression" || depth >= 32) {
    return node
  }
  const name = memberName(node)
  if (name === undefined) {
    return node
  }
  const object = contractValue(context, node.object, depth + 1)
  if (object.type !== "ObjectExpression") {
    return node
  }
  const match = object.properties.findLast((part) => {
    if (part.type === "SpreadElement") {
      return true
    }
    const key = keyName(part.key, part.computed)
    return key === name || key === undefined
  })
  return match?.type === "Property" &&
    match.kind === "init" &&
    keyName(match.key, match.computed) === name
    ? contractValue(context, match.value, depth + 1)
    : node
}

interface Values {
  readonly known: ReadonlySet<string>
  readonly opaque: boolean
}

/** Collect whole utilities or variant choices. Never interpret predicates as class names. */
export const contractValues = (
  context: Context,
  input: ESTree.Node,
  mode: "class" | "variant"
): Values => {
  const known = new Set<string>()
  const seen = new Set<ESTree.Node>()
  const pending = [input]
  let opaque = false
  for (const current of pending) {
    const node = contractValue(context, current)
    if (seen.has(node)) {
      continue
    }
    seen.add(node)
    if (
      node.type === "ConditionalExpression" ||
      node.type === "LogicalExpression"
    ) {
      pending.push(...classParts(context, node, "utilities"))
      continue
    }
    if (isGlobalNamed(context, node, "undefined")) {
      continue
    }
    const values = literals(context, node, mode)
    if (values !== undefined) {
      for (const value of values) {
        known.add(value)
      }
      continue
    }
    const parts = mode === "class" ? classChildren(context, node) : undefined
    if (parts === undefined) {
      opaque = true
      continue
    }
    pending.push(...parts)
    if (node.type === "ObjectExpression") {
      addObjectKeys(known, node)
    }
  }
  return { known, opaque }
}
