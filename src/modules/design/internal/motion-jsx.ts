import type { Context, ESTree, VisitorWithHooks } from "@oxlint/plugins"

import {
  ancestors,
  isFunctionNode,
  keyName,
  memberName,
} from "../../../lib/ast.ts"
import { importOf, importsFrom } from "../../../lib/imports.ts"
import { constInitializer, isGlobalNamed } from "../../../lib/scope.ts"
import { jsxValue } from "../../../lib/ui.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { attributeName } from "../../react/internal/jsx.ts"

const motionSource = (source: string): boolean =>
  source === "motion/react" || source === "framer-motion"

const reference = (context: Context, node: ESTree.Node): ESTree.Node =>
  resolveConst(
    context,
    node.type === "JSXIdentifier"
      ? (constInitializer(context, node) ?? node)
      : node
  )

export const motionExport = (
  context: Context,
  input: ESTree.Node
): string | undefined => {
  const node = reference(context, input)
  if (node.type === "Identifier" || node.type === "JSXIdentifier") {
    const binding = importOf(context, node)
    return binding !== undefined &&
      !binding.typeOnly &&
      motionSource(binding.source)
      ? binding.imported
      : undefined
  }
  if (node.type !== "MemberExpression" && node.type !== "JSXMemberExpression") {
    return undefined
  }
  const root = reference(context, node.object)
  if (root.type !== "Identifier" && root.type !== "JSXIdentifier") {
    return undefined
  }
  const binding = importOf(context, root)
  if (
    binding === undefined ||
    binding.typeOnly ||
    binding.imported !== undefined ||
    !motionSource(binding.source)
  ) {
    return undefined
  }
  return node.type === "JSXMemberExpression"
    ? node.property.name
    : memberName(node)
}

export type MotionProps = ReadonlyMap<string, ESTree.Node>

export const explicitProps = (
  opening: ESTree.JSXOpeningElement
): MotionProps | undefined => {
  const props = new Map<string, ESTree.Node>()
  for (const attr of opening.attributes) {
    if (attr.type === "JSXSpreadAttribute") {
      return undefined
    }
    props.set(attributeName(attr), jsxValue(attr) ?? attr)
  }
  return props
}

export const hasGuardedAncestor = (
  opening: ESTree.JSXOpeningElement,
  guarded: (props: MotionProps) => boolean
): boolean => {
  for (const node of ancestors(opening.parent)) {
    if (isFunctionNode(node)) {
      break
    }
    if (node.type === "JSXElement") {
      const props = explicitProps(node.openingElement)
      if (props === undefined || guarded(props)) {
        return true
      }
    }
  }
  return false
}

export const motionHandler = (context: Context, value: ESTree.Node): boolean =>
  isFunctionNode(value) ||
  value.type === "MemberExpression" ||
  (value.type === "Identifier" && !isGlobalNamed(context, value, "undefined"))

export const motionObject = (
  context: Context,
  input: ESTree.Node | undefined
): MotionProps | undefined => {
  if (input === undefined) {
    return undefined
  }
  const value = resolveConst(context, input)
  if (value.type !== "ObjectExpression") {
    return undefined
  }
  const fields = new Map<string, ESTree.Node>()
  for (const part of value.properties) {
    if (part.type === "SpreadElement" || part.kind !== "init" || part.method) {
      return undefined
    }
    const name = keyName(part.key, part.computed)
    if (name === undefined) {
      return undefined
    }
    fields.set(name, part.value)
  }
  return fields
}

interface MotionElement {
  readonly opening: ESTree.JSXOpeningElement
  readonly tag: string
  readonly factory: "m" | "motion"
  readonly props: MotionProps
}

export const forMotion = (
  context: Context,
  check: (element: MotionElement) => void
): VisitorWithHooks => {
  let active = false
  return {
    Program(node) {
      active = importsFrom(node, motionSource)
    },
    JSXOpeningElement(opening) {
      if (
        !active ||
        (opening.name.type === "JSXIdentifier" &&
          /^[a-z]/u.test(opening.name.name))
      ) {
        return
      }
      const name = reference(context, opening.name)
      if (
        name.type !== "JSXMemberExpression" &&
        name.type !== "MemberExpression"
      ) {
        return
      }
      const factory = motionExport(context, name.object)
      if (factory !== "motion" && factory !== "m") {
        return
      }
      const tag =
        name.type === "JSXMemberExpression"
          ? name.property.name
          : memberName(name)
      if (tag === undefined || !/^[a-z]/u.test(tag) || tag === "create") {
        return
      }
      const props = explicitProps(opening)
      if (props !== undefined) {
        check({ opening, tag, factory, props })
      }
    },
  }
}
