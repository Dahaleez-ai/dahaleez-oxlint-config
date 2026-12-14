import type { Context, ESTree } from "@oxlint/plugins"
import keywords from "colorjs.io/src/keywords.js"

import { staticString } from "../../../lib/ast.ts"
import { contractValue } from "./contract-values.ts"

const HEX = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/iu
const FUNCTION =
  /^(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color|device-cmyk)\(.+\)$/isu

const templateText = (
  node: ESTree.TemplateLiteral,
  read: (part: ESTree.Node) => string | number | undefined
): string | undefined => {
  let text = node.quasis[0]?.value.cooked ?? ""
  for (const [index, expression] of node.expressions.entries()) {
    const value = read(expression)
    if (value === undefined) {
      return undefined
    }
    text += `${value}${node.quasis[index + 1]?.value.cooked ?? ""}`
  }
  return text
}

/** Resolve literal CSS assembled from constants, without evaluating calls or runtime inputs. */
export const fixedCss = (
  context: Context,
  input: ESTree.Node
): string | number | undefined => {
  // why: Repeated concatenation can expand a short constant chain exponentially.
  let remaining = 64
  const read = (part: ESTree.Node): string | number | undefined => {
    remaining -= 1
    if (remaining < 0) {
      return undefined
    }
    const node = contractValue(context, part)
    if (node.type === "Literal" && typeof node.value === "number") {
      return node.value
    }
    if (
      node.type === "UnaryExpression" &&
      (node.operator === "-" || node.operator === "+")
    ) {
      const number = read(node.argument)
      if (typeof number === "number") {
        return node.operator === "-" ? -number : number
      }
    }
    if (node.type === "BinaryExpression" && node.operator === "+") {
      const left = read(node.left)
      const right = read(node.right)
      if (left === undefined || right === undefined) {
        return undefined
      }
      return typeof left === "number" && typeof right === "number"
        ? left + right
        : `${left}${right}`
    }
    if (node.type === "TemplateLiteral") {
      return templateText(node, read)
    }
    return staticString(node)
  }
  return read(input)
}

export const rawPaint = (
  context: Context,
  node: ESTree.Node,
  allowed: ReadonlySet<string>
): string | undefined => {
  const result = fixedCss(context, node)
  if (typeof result !== "string") {
    return undefined
  }
  const value = result.trim()
  if (allowed.has(value)) {
    return undefined
  }
  return HEX.test(value) ||
    Object.hasOwn(keywords, value.toLowerCase()) ||
    (FUNCTION.test(value) && !/\b(?:var\(|currentcolor\b)/iu.test(value))
    ? value
    : undefined
}
