import type { Context, ESTree, VisitorWithHooks } from "@oxlint/plugins"

import {
  ancestors,
  contains,
  isFunctionNode,
  keyName,
  memberName,
  staticString,
  unwrapChain,
} from "../../../lib/ast.ts"
import { importOf } from "../../../lib/imports.ts"
import { constInitializer } from "../../../lib/scope.ts"
import { htmlTag, jsxValue } from "../../../lib/ui.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { attributeName, intrinsicTag } from "../../react/internal/jsx.ts"
import { classTexts } from "../../tailwind/internal/class-values.ts"
import { effectArgs } from "./effect-options.ts"
import { utility } from "./utilities.ts"
import type { Utility } from "./utilities.ts"

interface Identity {
  readonly tag: string
  readonly from: string | undefined
}

export interface UiElement extends Identity {
  readonly node: ESTree.Node
  readonly classes: ReadonlyArray<Utility>
  readonly props: ReadonlyMap<string, ESTree.Node>
  readonly children: ReadonlyArray<ESTree.Node>
  readonly parent: UiElement | undefined
  readonly opaque: boolean
}

interface Inputs {
  readonly props: Map<string, ESTree.Node>
  readonly classes: Array<ESTree.Node>
  readonly children: Array<ESTree.Node>
  opaque: boolean
}

const inputs = (): Inputs => ({
  props: new Map(),
  classes: [],
  children: [],
  opaque: false,
})

const add = (
  data: Inputs,
  key: string | undefined,
  value: ESTree.Node
): void => {
  if (key === undefined) {
    data.opaque = true
    return
  }
  if (key === "class" || key === "className") {
    data.classes.push(value)
  } else if (key === "children") {
    data.children.push(value)
  }
  data.props.set(key, value)
}

const attributes = (
  context: Context,
  data: Inputs,
  node: ESTree.Node
): void => {
  const object = resolveConst(context, node)
  if (object.type !== "ObjectExpression") {
    data.opaque = true
    return
  }
  for (const prop of object.properties) {
    if (prop.type === "Property") {
      add(data, keyName(prop.key, prop.computed), prop.value)
    } else {
      data.opaque = true
    }
  }
}

const imported = (
  context: Context,
  input: ESTree.Node
): Identity | undefined => {
  const init =
    input.type === "JSXIdentifier"
      ? constInitializer(context, input)
      : undefined
  const ref = resolveConst(context, init ?? input)
  if (ref.type === "Identifier" || ref.type === "JSXIdentifier") {
    const binding = importOf(context, ref)
    return binding?.imported === undefined || binding.typeOnly
      ? undefined
      : { tag: binding.imported, from: binding.source }
  }
  if (ref.type !== "MemberExpression" && ref.type !== "JSXMemberExpression") {
    return undefined
  }
  const { object } = ref
  if (object.type !== "Identifier" && object.type !== "JSXIdentifier") {
    return undefined
  }
  const binding = importOf(context, object)
  const tag =
    ref.type === "MemberExpression" ? memberName(ref) : ref.property.name
  return binding !== undefined &&
    !binding.typeOnly &&
    binding.imported === undefined &&
    tag !== undefined
    ? { tag, from: binding.source }
    : undefined
}

const jsxInputs = (context: Context, node: ESTree.JSXElement): Inputs => {
  const data = inputs()
  for (const attr of node.openingElement.attributes) {
    if (attr.type === "JSXSpreadAttribute") {
      attributes(context, data, attr.argument)
    } else {
      add(data, attributeName(attr), jsxValue(attr) ?? attr)
    }
  }
  for (const child of node.children) {
    if (child.type === "JSXText" && child.value.trim() === "") {
      continue
    }
    data.children.push(
      child.type === "JSXExpressionContainer" ? child.expression : child
    )
  }
  return data
}

const method = (
  context: Context,
  data: Inputs,
  key: string | undefined,
  args: ReadonlyArray<ESTree.Node>
): void => {
  const [first, second] = args
  if (first === undefined) {
    return
  }
  if (key === "attr" && second !== undefined) {
    add(data, staticString(first), second)
  } else if (key === "attrs" || key === "props") {
    attributes(context, data, first)
  } else if (key === "class" || key === "children") {
    for (const arg of args) {
      add(data, key, arg)
    }
  } else {
    add(data, key, first)
  }
}

interface View {
  readonly id: Identity
  readonly data: Inputs
}

const builder = (
  context: Context,
  root: ESTree.CallExpression
): View | undefined => {
  const calls: Array<ESTree.CallExpression> = []
  let current = root
  while (
    current.callee.type === "MemberExpression" &&
    current.callee.object.type === "CallExpression"
  ) {
    calls.push(current)
    current = current.callee.object
  }
  const callee = unwrapChain(current.callee)
  const tag =
    callee.type === "MemberExpression" &&
    callee.object.type === "MemberExpression"
      ? htmlTag(context, callee.object)
      : undefined
  const id =
    tag === undefined ? imported(context, callee) : { tag, from: undefined }
  if (id === undefined) {
    return undefined
  }
  const data = inputs()
  if (tag !== undefined) {
    calls.push(current)
  } else {
    const args = current.arguments
    if (
      !args.some((arg) => arg.type === "Identifier" && arg.name === "h") &&
      id.from !== "effect/ui/kit" &&
      id.from?.startsWith("effect/ui/kit/") !== true
    ) {
      return undefined
    }
    for (const arg of effectArgs(context, current, id.from, id.tag)) {
      if (arg.type !== "Identifier" || arg.name !== "h") {
        attributes(context, data, arg)
      }
    }
  }
  for (const call of calls.toReversed()) {
    if (call.callee.type === "MemberExpression") {
      method(context, data, memberName(call.callee), call.arguments)
    }
  }
  return { id, data }
}

const childrenOf = new WeakMap<UiElement, Array<UiElement>>()

export const descendants = (element: UiElement): ReadonlyArray<UiElement> =>
  (childrenOf.get(element) ?? []).flatMap((child) => [
    child,
    ...descendants(child),
  ])

type Index = Map<ESTree.Node, UiElement>

const parentOf = (index: Index, node: ESTree.Node): UiElement | undefined => {
  let returned = false
  for (const ancestor of ancestors(node)) {
    if (ancestor.type === "ReturnStatement") {
      returned = true
    }
    if (isFunctionNode(ancestor)) {
      const call = ancestor.parent
      if (
        call.type === "CallExpression" &&
        call.arguments[0] === ancestor &&
        call.callee.type === "MemberExpression" &&
        (memberName(call.callee) === "map" ||
          memberName(call.callee) === "flatMap") &&
        (ancestor.body?.type !== "BlockStatement" || returned)
      ) {
        returned = false
        continue
      }
      return undefined
    }
    const parent = index.get(ancestor)
    if (parent !== undefined) {
      return parent.children.some((child) => contains(child, node))
        ? parent
        : undefined
    }
  }
  return undefined
}

const record = (
  context: Context,
  index: Index,
  node: ESTree.Node,
  { id, data }: View
): void => {
  const parent = parentOf(index, node)
  const classes = classTexts(context, data.classes).flatMap((part) =>
    (part.text.match(/\S+/gu) ?? []).map((token) => utility(part.node, token))
  )
  const element = {
    ...id,
    node,
    props: data.props,
    classes,
    parent,
    children: data.children,
    opaque: data.opaque,
  }
  index.set(node, element)
  childrenOf.set(element, [])
  if (parent !== undefined) {
    childrenOf.get(parent)?.push(element)
  }
}

// why: Share one file's index across rule instances without retaining the AST between lint runs.
const indexes = new WeakMap<ESTree.Program, Index>()

export const forElements = (
  context: Context,
  check: (element: UiElement) => void
): VisitorWithHooks => {
  let building: Index | undefined
  return {
    Program(node) {
      building = undefined
      if (!indexes.has(node)) {
        building = new Map()
        indexes.set(node, building)
      }
    },
    JSXElement(node) {
      if (building === undefined) {
        return
      }
      const open = node.openingElement
      const id = imported(context, open.name) ?? {
        tag: intrinsicTag(open) ?? "",
        from: undefined,
      }
      record(context, building, node, { id, data: jsxInputs(context, node) })
    },
    MemberExpression(node) {
      if (
        building === undefined ||
        node.parent.type === "MemberExpression" ||
        (node.parent.type === "CallExpression" && node.parent.callee === node)
      ) {
        return
      }
      const tag = htmlTag(context, node)
      if (tag !== undefined) {
        record(context, building, node, {
          id: { tag, from: undefined },
          data: inputs(),
        })
      }
    },
    CallExpression(node) {
      if (
        building === undefined ||
        (node.parent.type === "MemberExpression" &&
          node.parent.object === node &&
          node.parent.parent.type === "CallExpression" &&
          node.parent.parent.callee === node.parent)
      ) {
        return
      }
      const view = builder(context, node)
      if (view !== undefined) {
        record(context, building, node, view)
      }
    },
    "Program:exit"(node) {
      for (const element of indexes.get(node)?.values() ?? []) {
        check(element)
      }
      building = undefined
    },
  }
}
