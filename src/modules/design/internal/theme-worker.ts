import Color from "colorjs.io"
import { runAsWorker } from "synckit"

import { themeFor } from "./theme-source.ts"
import type { CompiledTheme, Compiler } from "./theme-source.ts"

export interface Candidate {
  readonly token: string
  readonly base: string
  readonly variants: string
  readonly kind: "color" | "scale" | undefined
}

export interface Match {
  readonly known: boolean
  readonly light?: number | undefined
  readonly dark?: number | undefined
  readonly suggestion?: string
}

const cache = new WeakMap<Compiler, Map<string, Match>>()
const classes = new WeakMap<Compiler, ReadonlyArray<string>>()
const palettes = new WeakMap<Compiler, ReadonlyMap<string, Color>>()

const generated = (compiler: Compiler, token: string): boolean =>
  Boolean(compiler.candidatesToCss([token])[0])

const oneChange = (input: string, word: string): boolean => {
  if (Math.abs(input.length - word.length) > 1 || input === word) {
    return false
  }
  let i = 0
  while (i < input.length && input[i] === word[i]) {
    i += 1
  }
  if (input.length !== word.length) {
    return (
      input.slice(i + Number(input.length > word.length)) ===
      word.slice(i + Number(word.length > input.length))
    )
  }
  return (
    input.slice(i + 1) === word.slice(i + 1) ||
    (input[i] === word[i + 1] &&
      input[i + 1] === word[i] &&
      input.slice(i + 2) === word.slice(i + 2))
  )
}

const withBase = (
  { token, base, variants }: Candidate,
  change: string
): string => variants + token.slice(variants.length).replace(base, () => change)

const spelling = (
  compiler: Compiler,
  candidate: Candidate
): string | undefined => {
  const { token, base, variants } = candidate
  if (base.length > 64 || base.includes("[")) {
    return undefined
  }
  const invalid = variants.includes("[")
    ? undefined
    : variants
        .split(":")
        .find((part) => part !== "" && !compiler.parseVariant(part))
  if (invalid !== undefined) {
    const variant = compiler
      .getVariants()
      .find(({ name }) => oneChange(invalid, name))
    if (!variant) {
      return undefined
    }
    const change = token.replace(`${invalid}:`, `${variant.name}:`)
    return generated(compiler, change) ? change : undefined
  }
  if (base.length < 4) {
    return undefined
  }
  let names = classes.get(compiler)
  if (!names) {
    names = compiler.getClassList().map(([name]) => name)
    classes.set(compiler, names)
  }
  const [key] = base.split("/", 1)
  if (key === undefined) {
    return undefined
  }
  const close = names.find((name) => oneChange(key, name))
  if (close === undefined) {
    return undefined
  }
  const change = withBase(candidate, base.replace(key, close))
  return generated(compiler, change) ? change : undefined
}

const colorValue = (compiler: Compiler, raw: string): Color | undefined => {
  let value = raw
  for (let depth = 0; depth < 6; depth += 1) {
    const name = /^var\((--[\w-]+)\)$/u.exec(value)?.[1]
    if (name === undefined) {
      break
    }
    value = compiler.resolveThemeValue(name) ?? ""
  }
  if (!value || value.includes("var(")) {
    return undefined
  }
  try {
    return new Color(value)
  } catch {
    return undefined
  }
}

const palette = (compiler: Compiler): ReadonlyMap<string, Color> => {
  const cached = palettes.get(compiler)
  if (cached) {
    return cached
  }
  const colors = new Map<string, Color>()
  for (const [key, entry] of compiler.theme.entries()) {
    if (!key.startsWith("--color-") || compiler.theme.hasDefault(key)) {
      continue
    }
    const color = colorValue(compiler, entry.value)
    if (color) {
      colors.set(key.slice(8), color)
    }
  }
  palettes.set(compiler, colors)
  return colors
}

const nearColor = (
  compiler: Compiler,
  candidate: Candidate
): string | undefined => {
  const match =
    /^(.+?)-(\[(?:color:)?(.+)\]|white|black|[a-z]+-\d+)(\/[^/]+)?$/u.exec(
      candidate.base
    )
  if (!match) {
    return undefined
  }
  const raw =
    match[3]?.replaceAll("_", " ") ??
    compiler.resolveThemeValue(`--color-${match[2]}`)
  const original = raw !== undefined ? colorValue(compiler, raw) : undefined
  if (!original) {
    return undefined
  }
  let closest: string | undefined
  let distance = 0.12
  for (const [name, color] of palette(compiler)) {
    const delta = original.distance(color, "oklab")
    if (delta >= distance || original.alpha !== color.alpha) {
      continue
    }
    const change = withBase(candidate, `${match[1]}-${name}${match[4] ?? ""}`)
    if (change !== candidate.token && generated(compiler, change)) {
      closest = change
      distance = delta
    }
  }
  return closest
}

const spacing =
  /^-?(?:[mp][xysetblr]?|gap(?:-[xy])?|space-[xy]|(?:min-|max-)?[wh]|size|basis|inset(?:-[xy])?|start|end|top|left|right|bottom|translate-[xy])$/u

const px = (raw: string): number | undefined => {
  const match = /^((?:\d*\.)?\d+)(px|rem)$/u.exec(raw)
  return match ? Number(match[1]) * (match[2] === "rem" ? 16 : 1) : undefined
}

const namedStep = (
  compiler: Compiler,
  key: string,
  value: number
): string | undefined => {
  const other = key === "text" ? "--text-" : "--spacing-"
  const prefix = key.startsWith("rounded") ? "--radius-" : other
  for (const [name, entry] of compiler.theme.entries()) {
    if (
      name.startsWith(prefix) &&
      !name.slice(prefix.length).includes("--") &&
      px(entry.value) === value
    ) {
      return `${key}-${name.slice(prefix.length)}`
    }
  }
  return undefined
}

const properties = new Map([
  ["padding", "p"],
  ["margin", "m"],
  ["width", "w"],
  ["height", "h"],
  ["font-size", "text"],
  ["border-radius", "rounded"],
  ["gap", "gap"],
])

const scaleUtility = (compiler: Compiler, base: string): string | undefined => {
  const property = /^\[([a-z-]+):(.+)\]$/u.exec(base)
  const match = /^(-?[a-z-]+)-\[(.+)\]$/u.exec(base)
  const key = property ? properties.get(property[1] ?? "") : match?.[1]
  const value = px((property ?? match)?.[2] ?? "")
  if (key === undefined || value === undefined) {
    return undefined
  }
  if (!spacing.test(key)) {
    return /^(?:text|rounded(?:-[a-z]+)?)$/u.test(key)
      ? namedStep(compiler, key, value)
      : undefined
  }
  const named = namedStep(compiler, key, value)
  if (named !== undefined) {
    return named
  }
  const unit = px(compiler.resolveThemeValue("--spacing") ?? "")
  if (unit === undefined || unit === 0) {
    return undefined
  }
  const step = value / unit
  if (
    !Number.isInteger(step * 10_000) ||
    compiler.resolveThemeValue(`--spacing-${step}`) !== undefined
  ) {
    return undefined
  }
  return `${key}-${step}`
}

const suggest = (
  compiler: Compiler,
  candidate: Candidate,
  known: boolean
): string | undefined => {
  if (candidate.kind === "color") {
    return nearColor(compiler, candidate)
  }
  if (!known) {
    return candidate.kind === undefined
      ? spelling(compiler, candidate)
      : undefined
  }
  if (candidate.kind !== "scale") {
    return undefined
  }
  const replacement = scaleUtility(compiler, candidate.base)
  if (replacement === undefined) {
    return undefined
  }
  const change = withBase(candidate, replacement)
  return generated(compiler, change) ? change : undefined
}

const luminance = (
  theme: CompiledTheme,
  key: string,
  dark: boolean
): number | undefined => {
  const { compiler, variables } = theme
  let name = key
  for (let depth = 0; depth < 8; depth += 1) {
    if (variables.ambiguous.has(name)) {
      return undefined
    }
    const raw =
      (dark ? variables.dark.get(name) : undefined) ??
      variables.light.get(name) ??
      compiler.resolveThemeValue(name)
    if (raw === undefined) {
      return undefined
    }
    const alias = /^var\(\s*(--[\w-]+)\s*\)$/u.exec(raw)?.[1]
    if (alias === undefined) {
      const color = colorValue(compiler, raw)
      return color?.alpha === 1
        ? color.to("srgb").toGamut().luminance
        : undefined
    }
    name = alias
  }
  return undefined
}

const colorMatch = (
  theme: CompiledTheme,
  base: string
): Pick<Match, "light" | "dark"> => {
  const name = /^(?:text|bg)-([\w-]+)$/u.exec(base)?.[1]
  if (name === undefined) {
    return {}
  }
  const key = `--color-${name}`
  return {
    light: luminance(theme, key, false),
    dark: luminance(theme, key, true),
  }
}

const check = (theme: CompiledTheme, candidate: Candidate): Match => {
  const { compiler, selectors } = theme
  let results = cache.get(compiler)
  if (!results || results.size >= 8192) {
    results = new Map()
    cache.set(compiler, results)
  }
  const { base, token } = candidate
  const cached = results.get(token)
  if (cached) {
    return cached
  }
  const known =
    selectors.has(token) ||
    /^(?:dark|group|peer|light)(?:\/[\w-]+)?$/u.test(base) ||
    generated(compiler, token)
  const suggestion = suggest(compiler, candidate, known)
  const colors = known ? colorMatch(theme, base) : {}
  const result =
    suggestion !== undefined
      ? { known, suggestion, ...colors }
      : { known, ...colors }
  results.set(token, result)
  return result
}

export const inspectTheme = async (
  cwd: string,
  entry: string,
  items: ReadonlyArray<Candidate>
): Promise<ReadonlyMap<string, Match> | string> => {
  let theme: CompiledTheme
  try {
    theme = await themeFor(cwd, entry)
  } catch (error) {
    return error instanceof Error ? error.message : "Failed to load the theme."
  }
  const output = new Map<string, Match>()
  for (const item of items) {
    try {
      output.set(item.token, check(theme, item))
    } catch {
      continue
    }
  }
  return output
}

runAsWorker(inspectTheme)
