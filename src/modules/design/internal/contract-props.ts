import type { Context, ESTree } from "@oxlint/plugins"

import { keyName, memberName, staticString } from "../../../lib/ast.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"
import { jsxValue } from "../../../lib/ui.ts"
import { attributeName } from "../../react/internal/jsx.ts"
import { contractValue } from "./contract-values.ts"
import { effectArgs } from "./effect-options.ts"

interface Prop {
  readonly name: string
  readonly node: ESTree.Node
  readonly value: ESTree.Node | null
}

type Props = Map<string, ReadonlySet<Prop>>

type Unknown = (node: ESTree.Node) => void

interface Reader {
  readonly context: Context
  readonly unknown: Unknown
}

type Spread = (props: Props, input: ESTree.Node, source: ESTree.Node) => void

const addObject = (
  { context, unknown }: Reader,
  props: Props,
  value: ESTree.ObjectExpression,
  spread: Spread
): void => {
  for (const part of value.properties) {
    if (part.type === "SpreadElement") {
      spread(props, part.argument, part)
      continue
    }
    const key = part.computed ? contractValue(context, part.key) : part.key
    const name = keyName(key, part.computed)
    if (name === undefined) {
      unknown(part)
    } else {
      props.set(name, new Set([{ name, node: part, value: part.value }]))
    }
  }
}

const spreadProps = (context: Context, unknown: Unknown): Spread => {
  const active = new Set<ESTree.Node>()
  // why: Acyclic object spreads can still double their expansion at every level.
  let budget = 512
  const spread: Spread = (props, input, source) => {
    budget -= 1
    if (budget < 0) {
      if (budget === -1) {
        unknown(source)
      }
      return
    }
    const value = contractValue(context, input)
    if (active.has(value)) {
      unknown(source)
      return
    }
    active.add(value)
    if (value.type === "ObjectExpression") {
      addObject({ context, unknown }, props, value, spread)
    } else if (
      value.type === "ConditionalExpression" ||
      value.type === "LogicalExpression"
    ) {
      const left = new Map(props)
      if (value.type === "ConditionalExpression") {
        spread(left, value.consequent, source)
        spread(props, value.alternate, source)
      } else {
        if (value.operator !== "&&") {
          spread(left, value.left, source)
        }
        spread(props, value.right, source)
      }
      for (const [name, choices] of left) {
        props.set(name, new Set([...choices, ...(props.get(name) ?? [])]))
      }
    } else if (
      value.type !== "Literal" &&
      !isGlobalNamed(context, value, "undefined")
    ) {
      unknown(source)
    }
    active.delete(value)
  }
  return spread
}

const chainedProps = (
  { context, unknown }: Reader,
  element: ESTree.CallExpression | ESTree.MemberExpression,
  props: Props,
  spread: Spread
): ReadonlyArray<Prop> => {
  const methods: Array<Prop> = []
  let current = element
  while (
    current.parent.type === "MemberExpression" &&
    current.parent.object === current &&
    current.parent.parent.type === "CallExpression" &&
    current.parent.parent.callee === current.parent
  ) {
    const { property } = current.parent
    const method = memberName(current.parent)
    current = current.parent.parent
    const [first, second] = current.arguments
    if (first === undefined) {
      continue
    }
    if (method === "attrs" || method === "props") {
      spread(props, first, first)
    } else if (method === "attr") {
      const name = staticString(contractValue(context, first))
      if (name === undefined) {
        unknown(first)
      } else {
        methods.push({ name, node: property, value: second ?? null })
      }
    } else if (method !== undefined) {
      for (const value of method === "class" ? current.arguments : [first]) {
        methods.push({ name: method, node: property, value })
      }
    }
  }
  return methods
}

/** Repeated builder methods can each apply styles. JSX and object properties use the last explicit value. */
export const contractProps = (
  context: Context,
  element:
    | ESTree.JSXOpeningElement
    | ESTree.CallExpression
    | ESTree.MemberExpression,
  unknown: Unknown,
  contract?: { readonly name: string; readonly from: string }
): ReadonlyArray<Prop> => {
  const props: Props = new Map()
  const spread = spreadProps(context, unknown)
  let methods: ReadonlyArray<Prop> = []
  if (element.type === "JSXOpeningElement") {
    for (const attr of element.attributes) {
      if (attr.type === "JSXSpreadAttribute") {
        spread(props, attr.argument, attr)
      } else {
        const name = attributeName(attr)
        props.set(name, new Set([{ name, node: attr, value: jsxValue(attr) }]))
      }
    }
  } else {
    if (element.type === "CallExpression") {
      for (const arg of effectArgs(
        context,
        element,
        contract?.from,
        contract?.name
      )) {
        spread(props, arg, arg)
      }
    }
    methods = chainedProps({ context, unknown }, element, props, spread)
  }
  return [...props.values()].flatMap((choices) => [...choices]).concat(methods)
}
