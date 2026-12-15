import type { Context, ESTree } from "@oxlint/plugins"

import { propertyNamed, staticString } from "../../../lib/ast.ts"
import { propertyName } from "./ast.ts"
import type { StateNode } from "./machine.ts"
import { constValue } from "./scope.ts"

type Children = ReadonlyMap<string, ESTree.Node>
const known = new WeakMap<StateNode, Children | null>()

const readChildren = (context: Context, state: StateNode): Children | null => {
  const property = propertyNamed(state.node, "states")
  if (
    !property ||
    state.node.properties.some((item) => propertyName(item) === undefined)
  ) {
    return null
  }
  const states = constValue(context, property.value)
  if (states.type !== "ObjectExpression") {
    return null
  }
  const children = new Map<string, ESTree.Node>()
  for (const item of states.properties) {
    const name = propertyName(item)
    if (item.type !== "Property" || name === undefined || children.has(name)) {
      return null
    }
    children.set(name, constValue(context, item.value))
  }
  return children
}

/** A spread or a computed key can add or replace any sibling. */
export const childrenOf = (
  context: Context,
  state: StateNode
): Children | null => {
  const cached = known.get(state)
  if (cached !== undefined) {
    return cached
  }
  const children = readChildren(context, state)
  known.set(state, children)
  return children
}

export const siblingTarget = (value: ESTree.Node): string | undefined => {
  const target = staticString(value)
  return target !== undefined && /^[^.#\\]+$/u.test(target) ? target : undefined
}

const edge = (node: ESTree.Node): string | undefined => {
  if (
    node.type !== "ObjectExpression" ||
    node.properties.some((item) => {
      const key = propertyName(item)
      return key === undefined || key === "states" || key === "type"
    })
  ) {
    return undefined
  }
  const always = propertyNamed(node, "always")?.value
  if (always?.type !== "ObjectExpression" || always.properties.length !== 1) {
    return undefined
  }
  const target = propertyNamed(always, "target")
  return target && siblingTarget(target.value)
}

/** Each unconditional static transition has a single successor. Visit each state at most once. */
export const reportCycles = (context: Context, state: StateNode): void => {
  const children = childrenOf(context, state)
  if (!children || children.size < 2) {
    return
  }
  const seen = new Set<string>()
  for (const start of children.keys()) {
    if (seen.has(start)) {
      continue
    }
    const path = new Set<string>()
    let current: string | undefined = start
    while (current !== undefined && !seen.has(current)) {
      seen.add(current)
      path.add(current)
      const child = children.get(current)
      const next = child && edge(child)
      if (child && next !== undefined && current !== next && path.has(next)) {
        context.report({
          node: propertyNamed(child, "always") ?? child,
          messageId: "cycle",
          data: { next },
        })
      }
      current = next
    }
  }
}
