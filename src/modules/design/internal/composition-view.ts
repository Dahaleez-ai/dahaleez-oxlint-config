import type { Context, ESTree } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { childValue } from "./composition.ts"
import { descendants } from "./elements.ts"
import type { UiElement } from "./elements.ts"

export const nativeTag = (element: UiElement): boolean =>
  element.from === undefined && /^[a-z][a-z0-9]*$/u.test(element.tag)

/** Unknown children, wrapper components and injected markup can supply parts or IDs. */
export const inspectable = (
  context: Context,
  root: UiElement,
  children: ReadonlyArray<UiElement>,
  knownPart?: (element: UiElement) => boolean
): boolean => {
  const nodes = new Set(children.map((item) => item.node))
  const known = (child: ESTree.Node): boolean => {
    const node = childValue(context, child)
    if (node.type === "JSXFragment" && node === child) {
      return node.children.every((part) => known(part))
    }
    return (
      nodes.has(node) ||
      node.type === "JSXText" ||
      node.type === "JSXEmptyExpression" ||
      node.type === "Literal" ||
      staticString(node) !== undefined
    )
  }
  return [root, ...children].every(
    (element) =>
      (element === root ||
        nativeTag(element) ||
        knownPart?.(element) === true) &&
      !element.opaque &&
      !element.props.has("dangerouslySetInnerHTML") &&
      !element.props.has("innerHTML") &&
      element.children.every((child) => known(child))
  )
}

/** A component subtree alone cannot rule out ID references into the surrounding document. */
export const documentView = (
  context: Context,
  element: UiElement
): ReadonlyArray<UiElement> | undefined => {
  let root = element
  while (root.parent !== undefined) {
    root = root.parent
  }
  if (!nativeTag(root) || (root.tag !== "html" && root.tag !== "body")) {
    return undefined
  }
  const children = descendants(root)
  return inspectable(context, root, children) ? [root, ...children] : undefined
}
