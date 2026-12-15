import type { Context, ESTree } from "@oxlint/plugins"

import { memberName, staticString } from "../../../lib/ast.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"
import { childValue } from "./composition.ts"
import { contractValues } from "./contract-values.ts"
import { descendants } from "./elements.ts"
import type { UiElement } from "./elements.ts"
import { knownLayout } from "./layout-elements.ts"

/** Repeated Effect class calls accumulate, even when the last call is static. */
const knownAdditionalClasses = (context: Context, item: UiElement): boolean => {
  if (item.props.has("classList")) {
    return false
  }
  const last = item.props.get("className") ?? item.props.get("class")
  const known = (value: ESTree.Node): boolean =>
    value === last || !contractValues(context, value, "class").opaque
  let node = item.node
  while (
    node.type === "CallExpression" &&
    node.callee.type === "MemberExpression"
  ) {
    if (
      memberName(node.callee) === "class" &&
      !node.arguments.every((value) => known(value))
    ) {
      return false
    }
    node = node.callee.object
  }
  return true
}

export const knownContentLayout = (
  context: Context,
  item: UiElement
): boolean =>
  knownLayout(context, item) && knownAdditionalClasses(context, item)

export const knownClassInputs = (
  context: Context,
  item: UiElement
): boolean => {
  const last = item.props.get("className") ?? item.props.get("class")
  return (
    (last === undefined || !contractValues(context, last, "class").opaque) &&
    knownAdditionalClasses(context, item)
  )
}

/** Only direct children in source order have predictable positions in a row or grid. */
export const layoutChildren = (
  element: UiElement
): ReadonlyMap<ESTree.Node, UiElement> =>
  new Map(
    descendants(element)
      .filter((item) => item.parent === element)
      .map((item) => [item.node, item])
  )

export const growingText = (
  context: Context,
  child: ESTree.Node,
  unbroken: boolean
): boolean => {
  const node = childValue(context, child)
  const text = node.type === "JSXText" ? node.value : staticString(node)
  if (text !== undefined) {
    return unbroken ? /\S{16}/u.test(text) : text.trim().length >= 16
  }
  if (node.type === "Identifier") {
    return !isGlobalNamed(context, node, "undefined")
  }
  return (
    node.type === "MemberExpression" &&
    !/^(?:length|size|count)$/u.test(memberName(node) ?? "") &&
    !(node.object.type === "Identifier" && node.object.name === "h")
  )
}

export const growingItem = (
  context: Context,
  item: UiElement,
  unbroken: boolean
): boolean =>
  knownContentLayout(context, item) &&
  !item.props.has("hidden") &&
  !item.classes.some(({ base }) =>
    /^(?:hidden$|sr-only$|absolute$|fixed$|truncate$|line-clamp-|overflow-(?:x-)?(?:hidden|clip|auto|scroll)$|(?:min-|max-)?w-|size-|break-all$|wrap-anywhere$)/u.test(
      base
    )
  ) &&
  item.children.some((child) => growingText(context, child, unbroken))
