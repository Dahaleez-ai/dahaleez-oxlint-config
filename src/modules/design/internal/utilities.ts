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

export const utilities = (
  context: Context,
  check: (
    item: Utility,
    group: ReadonlyArray<Utility>
  ) => Diagnostic | undefined,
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
