import type { ESTree } from "@oxlint/plugins"
import keywords from "colorjs.io/src/keywords.js"

import { staticString } from "../../../lib/ast.ts"
import { isPlainObject } from "../../../lib/decode.ts"

const PALETTE =
  /^(?:bg|text|decoration|placeholder|border(?:-[xysetblr])?|divide|outline|ring(?:-offset)?|shadow|inset-shadow|inset-ring|accent|caret|fill|stroke|from|via|to)-(?:white|black|(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-(?:50|[1-9]00|950))(?:\/.+)?$/u

const RAW_COLOR =
  /^(?:[\w-]+-)?\[(?:[\w-]+:)?(?:#[\da-f]{3,8}|(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color)\(.+\))\](?:\/.+)?$/iu

const OFF_SCALE =
  /^-?(?:[mp][xystberl]?|space-[xy]|gap(?:-[xy])?|inset(?:-[xy])?|start|end|top|right|bottom|left|(?:min-|max-)?[wh]|size|basis|rounded(?:-[a-z]+)?|border(?:-[a-z]+)?|text|leading|tracking|shadow|ring(?:-offset)?|outline(?:-offset)?|duration|delay|z|opacity|translate-[xy])-\[-?(?:\d*\.)?\d+(?:px|r?em|ms|s|%|v[hw]|dv[hw]|ch)?\](?:\/.+)?$/u

export const incomplete = (node: ESTree.Node, token: string): boolean => {
  if (
    node.type === "TemplateElement" &&
    node.parent.type === "TemplateLiteral"
  ) {
    const text = node.value.cooked ?? node.value.raw
    return (
      (!node.tail && text.endsWith(token)) ||
      (node.parent.quasis[0] !== node && text.startsWith(token))
    )
  }
  const parent = node.parent
  if (parent?.type !== "BinaryExpression" || parent.operator !== "+") {
    return false
  }
  const text = staticString(node)
  if (text === undefined) {
    return true
  }
  return parent.left === node
    ? text.endsWith(token) && !/^\s/u.test(staticString(parent.right) ?? "")
    : text.startsWith(token) && !/\s$/u.test(staticString(parent.left) ?? "")
}

const namedColor = (base: string): boolean => {
  const match =
    /^(?:(?:bg|text|decoration|placeholder|border(?:-[xysetblr])?|divide|outline|ring(?:-offset)?|shadow|inset-shadow|inset-ring|accent|caret|fill|stroke|from|via|to)-\[(?:color:)?|\[(?:[\w-]+-color|color|fill|stroke|background):)([a-z]+)\](?:\/.+)?$/iu.exec(
      base
    )
  return (
    match?.[1] !== undefined && Object.hasOwn(keywords, match[1].toLowerCase())
  )
}

export const tokenKind = (base: string): "color" | "scale" | undefined => {
  if (PALETTE.test(base) || RAW_COLOR.test(base) || namedColor(base)) {
    return "color"
  }
  if (OFF_SCALE.test(base)) {
    return "scale"
  }
  const arbitrary = /^(?:-?[\w-]+-)?\[(.+)\](?:\/.+)?$/u.exec(base)?.[1]
  if (
    arbitrary === undefined ||
    /(?:var|env|url|attr|theme)\(|^--|^['"]/iu.test(arbitrary)
  ) {
    return undefined
  }
  return /(?:^|[:_,(])[-+.]?\d/u.test(arbitrary) ? "scale" : undefined
}

export interface Family {
  readonly prefix: string
  readonly names: ReadonlySet<string>
}

export const namedFamilies = (value: unknown): ReadonlyArray<Family> => {
  if (!isPlainObject(value)) {
    return []
  }
  return Object.entries(value)
    .flatMap(([key, names]) =>
      /^[a-z][\w-]*$/u.test(key) &&
      Array.isArray(names) &&
      names.every((name) => typeof name === "string")
        ? [{ prefix: `${key}-`, names: new Set<string>(names) }]
        : []
    )
    .toSorted((a, b) => b.prefix.length - a.prefix.length)
}

export const unknownName = (
  families: ReadonlyArray<Family>,
  base: string
): boolean => {
  const name = base.replace(/^-/u, "").split("/", 1)[0] ?? ""
  const family = families.find(({ prefix }) => name.startsWith(prefix))
  if (family === undefined) {
    return false
  }
  const suffix = name.slice(family.prefix.length)
  return (
    /^[\w-]+$/u.test(suffix) &&
    /[a-z_]/iu.test(suffix) &&
    !suffix.endsWith("-") &&
    !family.names.has(suffix)
  )
}
