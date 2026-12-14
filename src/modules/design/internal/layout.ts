import type { Context, ESTree } from "@oxlint/plugins"

import { ancestors, contains } from "../../../lib/ast.ts"
import type { Utility } from "./utilities.ts"

/** A base declaration also applies inside a variant, but a narrower override cannot protect the base. */
export const hasClass = (
  classes: ReadonlyArray<Utility>,
  pattern: RegExp,
  variants = ""
): boolean =>
  classes.some(
    (item) =>
      (item.variants === "" || item.variants === variants) &&
      pattern.test(item.base)
  )

export const layoutFlag = (
  context: Context,
  key: string,
  fallback: boolean
): boolean => {
  const [options] = context.options
  const value =
    typeof options === "object" && options !== null && !Array.isArray(options)
      ? options[key]
      : undefined
  return typeof value === "boolean" ? value : fallback
}

export const BACKGROUND_URL: RegExp =
  /^(?:bg-\[(?:image:)?|\[background(?:-image)?:)url\(.+\)\]$/iu

/** Do not combine dimensions or spacing from mutually exclusive class literals. */
export const canCoexist = (left: ESTree.Node, right: ESTree.Node): boolean => {
  if (left === right) {
    return true
  }
  for (const parent of ancestors(left)) {
    if (
      parent.type === "JSXAttribute" ||
      parent.type === "VariableDeclarator" ||
      parent.type === "ExpressionStatement"
    ) {
      break
    }
    if (parent.type === "ConditionalExpression" && contains(parent, right)) {
      return (
        contains(parent.consequent, left) === contains(parent.consequent, right)
      )
    }
    if (
      parent.type === "LogicalExpression" &&
      parent.operator !== "&&" &&
      contains(parent, right)
    ) {
      return contains(parent.left, left) === contains(parent.left, right)
    }
  }
  return true
}
