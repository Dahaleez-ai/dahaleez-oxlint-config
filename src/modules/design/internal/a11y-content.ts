import type { Context, ESTree } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { exposure } from "./a11y-visibility.ts"
import { blank } from "./composition-branches.ts"
import { nativeTag } from "./composition-view.ts"
import { childValue } from "./composition.ts"
import { descendants } from "./elements.ts"
import type { UiElement } from "./elements.ts"

export const mayName = (context: Context, element: UiElement): boolean =>
  ["aria-label", "aria-labelledby", "title", "alt", "label"].some((key) => {
    const node = element.props.get(key)
    return (
      node !== undefined &&
      node.type !== "JSXAttribute" &&
      !blank(context, node)
    )
  })

const graphic = (
  element: UiElement,
  sources: ReadonlyArray<string>
): boolean => {
  if (nativeTag(element)) {
    return element.tag === "svg" || element.tag === "img"
  }
  if (element.from !== undefined) {
    return (
      element.tag.endsWith("Icon") ||
      sources.includes(element.from) ||
      /^(?:lucide(?:-react)?|@heroicons\/react|@phosphor-icons\/react)(?:\/|$)/u.test(
        element.from
      )
    )
  }
  const name =
    element.node.type === "JSXElement"
      ? element.node.openingElement.name
      : undefined
  return name?.type === "JSXIdentifier" && name.name.endsWith("Icon")
}

const injected = ({ props }: UiElement): boolean =>
  props.has("dangerouslySetInnerHTML") || props.has("innerHTML")

interface Content {
  readonly text: string
  readonly icon: boolean
}

/** Stop on unknown children. A hidden description can still supply a name via aria-labelledby. */
export const content = (
  context: Context,
  root: UiElement,
  mode: "visible" | "accessible",
  sources: ReadonlyArray<string> = []
): Content | undefined => {
  if (injected(root)) {
    return undefined
  }
  const elements = new Map(descendants(root).map((item) => [item.node, item]))
  const text: Array<string> = []
  let icon = false
  const visit = (child: ESTree.Node): boolean => {
    const node = childValue(context, child)
    if (node.type === "JSXFragment" && node === child) {
      return node.children.every((part) => visit(part))
    }
    if (blank(context, child)) {
      return true
    }
    const item = elements.get(node)
    if (item !== undefined) {
      return visitElement(item)
    }
    const label = node.type === "JSXText" ? node.value : staticString(node)
    if (label === undefined) {
      return false
    }
    text.push(label)
    return true
  }
  const visitElement = (item: UiElement): boolean => {
    if (item.opaque || injected(item)) {
      return false
    }
    const state = exposure(context, item, root)
    if (state === "unknown") {
      return false
    }
    const image = graphic(item, sources)
    icon ||= image
    if (state !== "visible") {
      return true
    }
    if (mode === "accessible" && mayName(context, item)) {
      return false
    }
    if (image) {
      return mode === "visible" || item.children.every((part) => visit(part))
    }
    if (!nativeTag(item)) {
      return false
    }
    if (mode === "visible" && item.props.has("lang")) {
      return false
    }
    if (
      mode === "visible" &&
      item.classes.some(({ base }) => base === "sr-only")
    ) {
      return true
    }
    return item.children.every((part) => visit(part))
  }
  return root.children.every((part) => visit(part))
    ? { text: text.join(" "), icon }
    : undefined
}
