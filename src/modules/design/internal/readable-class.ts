import type { Context, ESTree } from "@oxlint/plugins"

import {
  keyName,
  memberName,
  staticString,
  unwrapChain,
} from "../../../lib/ast.ts"
import { importedMember, importOf } from "../../../lib/imports.ts"
import { isGlobalNamed, variableOf } from "../../../lib/scope.ts"
import { classParts } from "../../tailwind/internal/class-values.ts"
import {
  CLASS_ATTRIBUTE,
  isJoiningCall,
} from "../../tailwind/internal/classes.ts"
import { importedClass } from "../../tailwind/internal/imported-classes.ts"
import { contractValue } from "./contract-values.ts"

const cva = new Set(["class-variance-authority"])
const configFirst = new Set(["cva"])
const tv = new Set(["tailwind-variants"])
const merge = new Set(["tailwind-merge"])

const helperName = (
  context: Context,
  node: ESTree.Node
): string | undefined => {
  if (node.type === "Identifier") {
    const binding = importOf(context, node)
    return binding?.typeOnly === true ? undefined : binding?.imported
  }
  if (node.type === "MemberExpression" && node.object.type === "Identifier") {
    const binding = importOf(context, node.object)
    if (
      binding !== undefined &&
      !binding.typeOnly &&
      binding.imported === undefined
    ) {
      return memberName(node)
    }
  }
  return undefined
}

const propsReceiver = (context: Context, input: ESTree.Node): boolean => {
  const receiver = contractValue(context, input)
  if (receiver.type === "Identifier") {
    const definition = variableOf(context, receiver)?.defs[0]
    return (
      definition?.type === "Parameter" ||
      (definition === undefined && receiver.name === "props")
    )
  }
  return (
    receiver.type === "MemberExpression" &&
    receiver.object.type === "ThisExpression" &&
    memberName(receiver) === "props"
  )
}

const forwarded = (
  context: Context,
  node: Extract<ESTree.Node, { type: "Identifier" | "MemberExpression" }>,
  extra: ReadonlySet<string>,
  read: Read
): boolean => {
  const allowed = (name: string): boolean =>
    CLASS_ATTRIBUTE.test(name) || extra.has(name)
  if (node.type === "MemberExpression") {
    return (
      allowed(memberName(node) ?? "") && propsReceiver(context, node.object)
    )
  }
  const definition = variableOf(context, node)?.defs[0]
  if (definition === undefined) {
    return allowed(node.name)
  }
  const parent = definition.name.parent
  const property = parent.type === "AssignmentPattern" ? parent.parent : parent
  const name =
    property.type === "Property"
      ? keyName(property.key, property.computed)
      : node.name
  if (
    name === undefined ||
    !allowed(name) ||
    (parent.type === "AssignmentPattern" && !read(parent.right))
  ) {
    return false
  }
  if (definition.type === "Parameter") {
    return true
  }
  if (
    definition.type !== "Variable" ||
    definition.node.type !== "VariableDeclarator"
  ) {
    return false
  }
  const { init } = definition.node
  if (init === null) {
    return (
      definition.node.parent.type === "VariableDeclaration" &&
      definition.node.parent.declare === true
    )
  }
  return property.type === "Property" && propsReceiver(context, init)
}

type Mode = "class" | "config" | "variants" | "choices" | "props"

type Read = (input: ESTree.Node, mode?: Mode) => boolean

const configFields = new Map<string, Mode>([
  ["variants", "variants"],
  ["base", "class"],
  ["extend", "class"],
  ["slots", "choices"],
  ["compoundVariants", "props"],
  ["compoundSlots", "props"],
])

const objectValues = (
  node: ESTree.ObjectExpression,
  mode: Mode,
  read: Read
): boolean =>
  node.properties.every((part) => {
    if (part.type === "SpreadElement") {
      return read(part.argument, mode)
    }
    if (mode === "class") {
      return !part.computed || read(part.key)
    }
    if (mode === "variants" || mode === "choices") {
      return (
        part.kind === "init" &&
        read(part.value, mode === "variants" ? "choices" : "class")
      )
    }
    const name = keyName(part.key, part.computed)
    if (name === undefined) {
      return false
    }
    const field = mode === "config" ? configFields.get(name) : undefined
    if (field !== undefined) {
      return read(part.value, field)
    }
    return !CLASS_ATTRIBUTE.test(name) || read(part.value)
  })

const variantCall = (
  context: Context,
  factory: ESTree.CallExpression,
  read: Read
): boolean => {
  const [first, second] = factory.arguments
  const callee = contractValue(context, factory.callee)
  if (importedMember(context, callee, cva) === "cva") {
    return (
      (first === undefined || read(first)) &&
      (second === undefined || read(second, "config"))
    )
  }
  return (
    (importedMember(context, callee, tv) === "tv" ||
      importedMember(context, callee, configFirst) === "cva") &&
    first !== undefined &&
    read(first, "config")
  )
}

const combines = (context: Context, callee: ESTree.Node): boolean =>
  isGlobalNamed(context, callee, "cn") ||
  importedMember(context, callee, merge) === "twMerge" ||
  importedMember(context, callee, cva) === "cx" ||
  importedMember(context, callee, configFirst) === "cx" ||
  (callee.type === "Identifier" &&
    callee.name === "cn" &&
    variableOf(context, callee)?.defs[0]?.node.type === "VariableDeclarator")

const readableCall = (
  context: Context,
  node: ESTree.CallExpression,
  helpers: ReadonlySet<string>,
  read: Read
): boolean => {
  const callee = contractValue(context, node.callee)
  const name = helperName(context, callee)
  if (name !== undefined && helpers.has(name)) {
    return true
  }
  if (callee.type === "CallExpression") {
    return (
      variantCall(context, callee, read) &&
      node.arguments.every((arg) => read(arg, "props"))
    )
  }
  if (
    callee.type === "MemberExpression" &&
    memberName(callee) === "join" &&
    node.arguments[0] !== undefined &&
    staticString(node.arguments[0]) === " "
  ) {
    return read(callee.object)
  }
  return (
    (name === "cn" ||
      combines(context, callee) ||
      isJoiningCall(context, node)) &&
    node.arguments.every((arg) => read(arg))
  )
}

// why: require-static-classes owns interpolations that cut through a token.
const splitTemplate = (node: ESTree.TemplateLiteral): boolean =>
  node.quasis.some((quasi, index) => {
    const text = quasi.value.cooked ?? quasi.value.raw
    return (
      (index > 0 && /^\S/u.test(text)) ||
      (!quasi.tail && /\S$/u.test(text)) ||
      (index > 0 && !quasi.tail && text === "")
    )
  })

const tokenEdge = (input: ESTree.Node, edge: "start" | "end"): boolean => {
  const node = unwrapChain(input)
  if (node.type === "ConditionalExpression") {
    return tokenEdge(node.consequent, edge) || tokenEdge(node.alternate, edge)
  }
  if (node.type === "LogicalExpression") {
    return (
      tokenEdge(node.right, edge) ||
      (node.operator !== "&&" && tokenEdge(node.left, edge))
    )
  }
  if (node.type === "BinaryExpression" && node.operator === "+") {
    return tokenEdge(edge === "start" ? node.left : node.right, edge)
  }
  const value = staticString(node) ?? ""
  return edge === "start" ? /^\S/u.test(value) : /\S$/u.test(value)
}

interface Reader {
  readonly context: Context
  readonly passthrough: ReadonlySet<string>
  readonly helpers: ReadonlySet<string>
  readonly read: Read
}

const inspect = (reader: Reader, node: ESTree.Node, mode: Mode): boolean => {
  const { context, read } = reader
  if (node.type === "ObjectExpression") {
    return objectValues(node, mode, read)
  }
  if (
    node.type === "ConditionalExpression" ||
    node.type === "LogicalExpression" ||
    node.type === "SpreadElement" ||
    node.type === "ArrayExpression"
  ) {
    return classParts(context, node, "utilities").every((part) =>
      read(part, mode)
    )
  }
  if (node.type === "Literal" || isGlobalNamed(context, node, "undefined")) {
    return true
  }
  if (mode !== "class") {
    return false
  }
  return classExpression(reader, node)
}

const classExpression = (
  { context, read, helpers, passthrough }: Reader,
  node: ESTree.Node
): boolean => {
  switch (node.type) {
    case "TemplateLiteral":
      return splitTemplate(node) || node.expressions.every((part) => read(part))
    case "BinaryExpression":
      return (
        node.operator === "+" &&
        (tokenEdge(node.left, "end") ||
          tokenEdge(node.right, "start") ||
          (read(node.left) && read(node.right)))
      )
    case "CallExpression":
      return readableCall(context, node, helpers, read)
    case "MemberExpression":
      if (memberName(node) === undefined) {
        return read(node.object, "choices")
      }
      break
    case "Identifier":
      break
    default:
      return false
  }
  return (
    importedClass(context, node) !== undefined ||
    forwarded(context, node, passthrough, read)
  )
}

/** Only inspect values that contribute classes. A variant selector or object flag can be dynamic. */
export const readableClass = (
  context: Context,
  value: ESTree.Node,
  helpers: ReadonlySet<string>,
  passthrough: ReadonlySet<string>
): boolean => {
  const seen = new Map<ESTree.Node, Set<Mode>>()
  const active = new Set<ESTree.Node>()
  const read: Read = (input, mode = "class") => {
    const node = unwrapChain(contractValue(context, unwrapChain(input)))
    if (active.has(node) || active.size >= 64) {
      return false
    }
    const modes = seen.get(node) ?? new Set<Mode>()
    if (modes.has(mode)) {
      return true
    }
    active.add(node)
    const valid = inspect(reader, node, mode)
    active.delete(node)
    if (!valid) {
      return false
    }
    modes.add(mode)
    seen.set(node, modes)
    return true
  }
  const reader = { context, helpers, passthrough, read }
  return read(value)
}

/** Reuse the recipe shape so option labels and defaults never become class names. */
export const recipeClasses = (
  context: Context,
  factory: ESTree.CallExpression
): ReadonlyArray<ESTree.Node> | undefined => {
  const result: Array<ESTree.Node> = []
  const seen = new Set<ESTree.Node>()
  const read: Read = (input, mode = "class") => {
    const node = contractValue(context, input)
    if (seen.has(node) || seen.size >= 512) {
      return true
    }
    seen.add(node)
    if (mode === "class" && node.type !== "ObjectExpression") {
      result.push(node)
    } else if (node.type === "ObjectExpression") {
      if (
        mode === "class" &&
        importedMember(context, factory.callee, tv) === "tv"
      ) {
        objectValues(node, "choices", read)
      } else {
        objectValues(node, mode, read)
      }
    } else if (node.type !== "CallExpression") {
      for (const part of classParts(context, node, "utilities")) {
        read(part, mode)
      }
    }
    return true
  }
  return variantCall(context, factory, read) ? result : undefined
}
