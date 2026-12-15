import type { ESTree } from "@oxlint/plugins"

import {
  isFunctionNode,
  keyName,
  unwrapExpression,
  walk,
} from "../../../lib/ast.ts"
import type { FunctionNode } from "../../../lib/ast.ts"

export const propertyName = (
  property: ESTree.ObjectPropertyKind
): string | undefined =>
  property.type === "Property"
    ? keyName(property.key, property.computed)
    : undefined

export const ownProperties = (
  object: ESTree.ObjectExpression
): ReadonlyArray<ESTree.ObjectProperty> =>
  object.properties.filter(
    (property): property is ESTree.ObjectProperty =>
      property.type === "Property"
  )

export const hasSpread = (object: ESTree.ObjectExpression): boolean =>
  object.properties.some((property) => property.type === "SpreadElement")

export const isUndefinedValue = (node: ESTree.Node): boolean => {
  const value = unwrapExpression(node)
  return (
    (value.type === "Identifier" && value.name === "undefined") ||
    (value.type === "UnaryExpression" && value.operator === "void")
  )
}

/** The return statements that belong to `fn` itself, not to functions nested inside it. */
export const ownReturns = (fn: FunctionNode): Array<ESTree.ReturnStatement> => {
  const returns: Array<ESTree.ReturnStatement> = []
  if (fn.body?.type !== "BlockStatement") {
    return returns
  }
  walk(fn.body, (node) => {
    if (isFunctionNode(node) || node.type === "ClassBody") {
      return false
    }
    if (node.type === "ReturnStatement") {
      returns.push(node)
    }
    return undefined
  })
  return returns
}

export const resultBranches = (
  node: ESTree.Node
): Array<ESTree.Node | undefined> => {
  const value = unwrapExpression(node)
  if (value.type === "ConditionalExpression") {
    return [
      ...resultBranches(value.consequent),
      ...resultBranches(value.alternate),
    ]
  }
  return isUndefinedValue(value) ? [undefined] : [value]
}

/** Every value `fn` can return as an expression: the arrow body, or each `return` argument, with conditional
 * branches split apart. `undefined` stands for a path that returns nothing. */
export const returnedValues = (
  fn: FunctionNode
): ReadonlyArray<ESTree.Node | undefined> => {
  if (fn.body === null) {
    return []
  }
  if (fn.body.type !== "BlockStatement") {
    return resultBranches(fn.body)
  }
  const values = ownReturns(fn).flatMap((statement) =>
    statement.argument === null
      ? [undefined]
      : resultBranches(statement.argument)
  )
  return fallsThrough(fn.body) ? [...values, undefined] : values
}

const fallsThrough = (block: ESTree.BlockStatement): boolean => {
  const last = block.body.at(-1)
  if (last === undefined) {
    return true
  }
  if (last.type === "ReturnStatement" || last.type === "ThrowStatement") {
    return false
  }
  if (last.type === "IfStatement") {
    return (
      last.alternate === null ||
      branchFallsThrough(last.consequent) ||
      branchFallsThrough(last.alternate)
    )
  }
  return true
}

const branchFallsThrough = (statement: ESTree.Statement): boolean => {
  if (statement.type === "BlockStatement") {
    return fallsThrough(statement)
  }
  if (statement.type === "IfStatement") {
    return (
      statement.alternate === null ||
      branchFallsThrough(statement.consequent) ||
      branchFallsThrough(statement.alternate)
    )
  }
  return (
    statement.type !== "ReturnStatement" && statement.type !== "ThrowStatement"
  )
}

/** Levenshtein distance, used to suggest the key an author most likely meant. */
const distance = (left: string, right: string): number => {
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index)
  for (let row = 1; row <= left.length; row += 1) {
    const current = [row]
    for (let column = 1; column <= right.length; column += 1) {
      const substitution =
        (previous[column - 1] ?? 0) +
        (left[row - 1] === right[column - 1] ? 0 : 1)
      current.push(
        Math.min(
          (previous[column] ?? 0) + 1,
          (current[column - 1] ?? 0) + 1,
          substitution
        )
      )
    }
    previous = current
  }
  return previous[right.length] ?? 0
}

export const closest = (
  name: string,
  candidates: Iterable<string>
): string | undefined => {
  let best: string | undefined
  let bestDistance = Math.max(2, Math.floor(name.length / 3)) + 1
  for (const candidate of candidates) {
    const candidateDistance = distance(
      name.toLowerCase(),
      candidate.toLowerCase()
    )
    if (candidateDistance < bestDistance) {
      best = candidate
      bestDistance = candidateDistance
    }
  }
  return best
}

export const didYouMean = (
  name: string,
  candidates: Iterable<string>
): string => {
  const suggestion = closest(name, candidates)
  return suggestion === undefined ? "" : ` (did you mean \`${suggestion}\`?)`
}

export const codeList = (keys: Iterable<string>): string =>
  [...keys].map((key) => `\`${key}\``).join(", ")
