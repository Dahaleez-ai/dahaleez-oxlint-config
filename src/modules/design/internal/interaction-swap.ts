import type { Context, ESTree } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { importOf } from "../../../lib/imports.ts"
import { htmlTag } from "../../../lib/ui.ts"
import type { ComponentContract } from "./components.ts"
import { childValue } from "./composition.ts"
import type { UiElement } from "./elements.ts"

const iconName = (node: ESTree.Node): ESTree.Node => {
  if (node.type === "JSXElement") {
    return node.openingElement.name
  }
  let current = node
  while (
    current.type === "CallExpression" &&
    current.callee.type === "MemberExpression"
  ) {
    const receiver = current.callee.object
    if (
      receiver.type !== "CallExpression" &&
      receiver.type !== "MemberExpression"
    ) {
      break
    }
    current = receiver
  }
  return current.type === "CallExpression" ? current.callee : current
}

const namespaceIcon = (
  context: Context,
  name: ESTree.JSXMemberExpression | ESTree.MemberExpression,
  sources: ReadonlyArray<string>
): boolean => {
  const binding =
    name.object.type === "JSXIdentifier" || name.object.type === "Identifier"
      ? importOf(context, name.object)
      : undefined
  return (
    binding !== undefined &&
    !binding.typeOnly &&
    binding.imported === undefined &&
    (sources.includes(binding.source) ||
      ((name.property.type === "JSXIdentifier" ||
        name.property.type === "Identifier") &&
        name.property.name.endsWith("Icon")))
  )
}

const icon = (
  context: Context,
  node: ESTree.Node,
  sources: ReadonlyArray<string>
): boolean => {
  const name = iconName(node)
  if (
    name.type === "JSXIdentifier" &&
    (name.name === "svg" || name.name === "img")
  ) {
    return true
  }
  if (name.type === "MemberExpression" && htmlTag(context, name) === "svg") {
    return true
  }
  if (name.type === "JSXMemberExpression" || name.type === "MemberExpression") {
    return namespaceIcon(context, name, sources)
  }
  if (name.type !== "JSXIdentifier" && name.type !== "Identifier") {
    return false
  }
  const binding = importOf(context, name)
  return (
    binding !== undefined &&
    !binding.typeOnly &&
    (sources.includes(binding.source) ||
      binding.imported?.endsWith("Icon") === true)
  )
}

export const swap = (
  context: Context,
  element: UiElement,
  kind: "icon" | "label",
  contract: ComponentContract
): ESTree.ConditionalExpression | undefined => {
  const prop = element.props.get(kind)
  const children =
    prop === undefined ? element.children : [prop, ...element.children]
  for (const child of children) {
    const node = childValue(context, child)
    if (node.type !== "ConditionalExpression") {
      continue
    }
    const left = childValue(context, node.consequent)
    const right = childValue(context, node.alternate)
    if (
      kind === "label" ||
      (child === prop && staticString(left) !== undefined)
    ) {
      const first = staticString(left)
      const second = staticString(right)
      if (first !== undefined && second !== undefined && first !== second) {
        return node
      }
    } else if (
      icon(context, left, contract.icon?.sources ?? []) &&
      icon(context, right, contract.icon?.sources ?? []) &&
      context.sourceCode.getText(left) !== context.sourceCode.getText(right)
    ) {
      return node
    }
  }
  return undefined
}

export const swapMotion = ({ classes }: UiElement): boolean =>
  classes.some(({ base, variants }) => {
    if (variants !== "" && variants !== "motion-safe:") {
      return false
    }
    // why: require-motion-preference owns the fallback for keyframes.
    if (/^animate-(?!none$)/u.test(base)) {
      return true
    }
    return (
      /^transition(?:-(?:all|opacity|transform))?$/u.test(base) &&
      (variants === "motion-safe:" ||
        classes.some(
          (item) =>
            item.variants === "motion-reduce:" &&
            /^(?:transition-none|duration-0)$/u.test(item.base)
        ))
    )
  })
