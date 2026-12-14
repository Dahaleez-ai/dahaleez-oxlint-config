import type {
  Context,
  Diagnostic,
  ESTree,
  VisitorWithHooks,
} from "@oxlint/plugins"

import { ancestors, contains } from "../../../lib/ast.ts"
import { classVisitor } from "../../tailwind/internal/class-values.ts"

export interface Utility {
  readonly node: ESTree.Node
  readonly token: string
  readonly variants: string
  readonly base: string
}

/** A colon in an arbitrary variant or a typed CSS value is not a variant separator. */
export const utility = (node: ESTree.Node, token: string): Utility => {
  let depth = 0
  let start = 0
  for (let index = 0; index < token.length; index += 1) {
    const char = token[index]
    if (char === "[" || char === "(") {
      depth += 1
    } else if (char === "]" || char === ")") {
      depth -= 1
    } else if (char === ":" && depth === 0) {
      start = index + 1
    }
  }
  return {
    node,
    token,
    variants: token.slice(0, start),
    base: token.slice(start).replaceAll(/^!|!$/gu, ""),
  }
}

type Group = ReadonlyArray<Utility>
const branches = new WeakMap<Group, ReadonlyArray<Group>>()

const conditions = (
  group: Group
): Set<ESTree.ConditionalExpression | ESTree.LogicalExpression> => {
  const result = new Set<
    ESTree.ConditionalExpression | ESTree.LogicalExpression
  >()
  for (const node of new Set(group.map((item) => item.node))) {
    for (const parent of ancestors(node)) {
      if (
        parent.type === "JSXAttribute" ||
        parent.type === "VariableDeclarator" ||
        parent.type === "ExpressionStatement" ||
        parent.type === "ArrowFunctionExpression" ||
        (parent.type === "CallExpression" &&
          parent.callee.type === "MemberExpression" &&
          parent.callee.property.type === "Identifier" &&
          ["class", "attr", "attrs", "props"].includes(
            parent.callee.property.name
          ))
      ) {
        break
      }
      if (
        parent.type === "ConditionalExpression" ||
        parent.type === "LogicalExpression"
      ) {
        result.add(parent)
      }
    }
  }
  return result
}

/** Keep companion classes in the same execution path. Bound expansion for long helper calls. */
export const classBranches = (group: Group): ReadonlyArray<Group> => {
  const cached = branches.get(group)
  if (cached !== undefined) {
    return cached
  }
  let paths: ReadonlyArray<Group> = [group]
  for (const condition of conditions(group)) {
    if (paths.length >= 16) {
      break
    }
    const left =
      condition.type === "ConditionalExpression"
        ? condition.consequent
        : condition.left
    const right =
      condition.type === "ConditionalExpression"
        ? condition.alternate
        : condition.right
    paths = paths.flatMap((path) =>
      path.some((item) => contains(condition, item.node))
        ? [
            path.filter((item) => !contains(left, item.node)),
            path.filter((item) => !contains(right, item.node)),
          ]
        : [path]
    )
  }
  branches.set(group, paths)
  return paths
}

/** A conditional companion must cover the branch where the utility applies. */
export const covers = (
  target: ESTree.Node,
  companion: ESTree.Node
): boolean => {
  if (target === companion) {
    return true
  }
  for (const parent of ancestors(companion)) {
    if (
      parent.type === "JSXAttribute" ||
      parent.type === "VariableDeclarator" ||
      parent.type === "ExpressionStatement"
    ) {
      break
    }
    if (
      parent.type === "ConditionalExpression" &&
      !contains(
        contains(parent.consequent, companion)
          ? parent.consequent
          : parent.alternate,
        target
      )
    ) {
      return false
    }
    if (
      parent.type === "LogicalExpression" &&
      !contains(
        contains(parent.right, companion) ? parent.right : parent.left,
        target
      )
    ) {
      return false
    }
  }
  return true
}

type Check = (item: Utility, group: Group) => Diagnostic | undefined

export const utilities = (
  context: Context,
  check: Check,
  before?: () => boolean
): VisitorWithHooks => {
  const reported = new Map<ESTree.Node, Set<string>>()
  return classVisitor(
    context,
    (parts) => {
      const group = parts.flatMap(({ node, text }) =>
        (text.match(/\S+/gu) ?? []).map((token) => utility(node, token))
      )
      for (const item of group) {
        const seen = reported.get(item.node)
        if (seen?.has(item.token) !== true) {
          const report = check(item, group)
          if (report === undefined) {
            continue
          }
          context.report(report)
          const tokens = seen ?? new Set<string>()
          tokens.add(item.token)
          reported.set(item.node, tokens)
        }
      }
    },
    () => {
      reported.clear()
      return before?.() ?? true
    }
  )
}

export const branchUtilities = (
  context: Context,
  check: Check,
  before?: () => boolean
): VisitorWithHooks =>
  utilities(
    context,
    (item, group) => {
      for (const path of classBranches(group)) {
        if (path === group || path.includes(item)) {
          const diagnostic = check(item, path)
          if (diagnostic !== undefined) {
            return diagnostic
          }
        }
      }
      return undefined
    },
    before
  )
