import { existsSync, realpathSync, statSync } from "node:fs"
import { createRequire, findPackageJSON } from "node:module"
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path"

import { parse } from "postcss"
import { __unstable__loadDesignSystem as loadDesignSystem } from "tailwindcss"

import { isPlainObject } from "../../../lib/decode.ts"
import { addSelectors, readBoundedFile } from "./stylesheet-files.ts"

export type Compiler = Awaited<ReturnType<typeof loadDesignSystem>>

interface Sheet {
  readonly base: string
  readonly path: string
  readonly content: string
}

export interface ThemeVariables {
  readonly light: Map<string, string>
  readonly dark: Map<string, string>
  readonly ambiguous: Set<string>
}

export interface CompiledTheme {
  readonly variables: ThemeVariables
  readonly compiler: Compiler
  readonly selectors: ReadonlySet<string>
  readonly files: ReadonlyMap<string, string>
}

const stamp = (path: string): string => {
  const { mtimeNs, ctimeNs, size, ino } = statSync(path, { bigint: true })
  return `${mtimeNs}:${ctimeNs}:${size}:${ino}`
}

const current = (theme: CompiledTheme): boolean => {
  for (const [path, time] of theme.files) {
    if (stamp(path) !== time) {
      return false
    }
  }
  return true
}

const local = (root: string, path: string): boolean => {
  const name = relative(root, path)
  return !isAbsolute(name) && name !== ".." && !name.startsWith(`..${sep}`)
}

/** A CSS import can expose just the style condition, which Node resolution ignores. */
const styleExport = (base: string, id: string): string | undefined => {
  if (!/^(?:@[\w-]+\/)?[\w-]+$/u.test(id)) {
    return undefined
  }
  const manifest = findPackageJSON(id, join(base, "package.json"))
  if (manifest === undefined) {
    return undefined
  }
  const data: unknown = JSON.parse(
    readBoundedFile(manifest, 256 * 1024)?.toString("utf8") ?? "{}"
  )
  if (
    !isPlainObject(data) ||
    !("exports" in data) ||
    !isPlainObject(data.exports)
  ) {
    return undefined
  }
  const item = "." in data.exports ? data.exports["."] : data.exports
  if (
    !isPlainObject(item) ||
    !("style" in item) ||
    typeof item.style !== "string" ||
    !item.style.startsWith("./") ||
    !item.style.endsWith(".css")
  ) {
    return undefined
  }
  const root = realpathSync(dirname(manifest))
  const path = realpathSync(resolve(root, item.style))
  return local(root, path) ? path : undefined
}

const packageFile = (base: string, id: string): string => {
  const source = id === "tailwindcss" ? "tailwindcss/index.css" : id
  try {
    return createRequire(join(base, "package.json")).resolve(source)
  } catch (error) {
    if (
      !/^tailwindcss\/(?:theme|index|preflight|utilities)(?:\.css)?$/u.test(
        source
      )
    ) {
      const css = styleExport(base, id)
      if (css !== undefined) {
        return css
      }
      throw error
    }
    return createRequire(import.meta.url).resolve(source)
  }
}

const stylesheet = (root: string, base: string, id: string): string => {
  if (/^(?:[a-z]+:|\/)|[\\?#]/iu.test(id)) {
    throw new Error("Expected a CSS import.")
  }
  const path = resolve(base, id)
  const relativeImport = id.startsWith(".") || existsSync(path)
  const file = realpathSync(relativeImport ? path : packageFile(base, id))
  if (
    !file.endsWith(".css") ||
    (!local(root, file) && !file.split(sep).includes("node_modules"))
  ) {
    throw new Error("Stylesheet is outside the workspace.")
  }
  return file
}

const collectVariables = (
  css: ReturnType<typeof parse>,
  variables: ThemeVariables
): void => {
  css.walkDecls(/^--/u, (decl) => {
    const parent = decl.parent
    if (parent?.type !== "rule") {
      return
    }
    const selector = parent.selector.trim()
    const map = selector === ":root" ? variables.light : variables.dark
    if (
      parent.parent?.type !== "root" ||
      !/^(?::root|(?:[.]dark|:root[.]dark|\[data-theme=["']?dark["']?\]))$/u.test(
        selector
      ) ||
      (map.has(decl.prop) && map.get(decl.prop) !== decl.value)
    ) {
      variables.ambiguous.add(decl.prop)
    } else {
      map.set(decl.prop, decl.value)
    }
  })
}

const compile = async (root: string, entry: string): Promise<CompiledTheme> => {
  const files = new Map<string, string>()
  const selectors = new Set<string>()
  const variables: ThemeVariables = {
    light: new Map(),
    dark: new Map(),
    ambiguous: new Set(),
  }
  let remaining = 1024 * 1024
  let attempts = 0
  const load = (path: string): Sheet => {
    attempts += 1
    if (attempts > 32) {
      throw new Error("Too many theme imports.")
    }
    const time = stamp(path)
    const bytes = readBoundedFile(path, remaining)
    if (!bytes) {
      throw new Error("Theme exceeds the stylesheet read limit.")
    }
    remaining -= bytes.length
    files.set(path, time)
    const content = bytes.toString("utf8")
    const parsed = parse(content, { from: path, map: false })
    parsed.walkAtRules(/^(?:config|plugin)$/iu, () => {
      throw new Error("JavaScript theme modules are not evaluated.")
    })
    collectVariables(parsed, variables)
    parsed.walkRules((rule) => addSelectors(selectors, rule.selector))
    return { path, base: dirname(path), content }
  }
  const sheet = load(entry)
  const compiler = await loadDesignSystem(sheet.content, {
    from: entry,
    base: sheet.base,
    loadStylesheet: (id, base) =>
      Promise.resolve(load(stylesheet(root, base, id))),
  })
  return { compiler, selectors, files, variables }
}

const themes = new Map<string, CompiledTheme>()

/** Keep compiler state per stylesheet, invalidating it when any imported file changes. */
export const themeFor = async (
  cwd: string,
  entry: string
): Promise<CompiledTheme> => {
  const root = realpathSync(cwd)
  const path = realpathSync(entry)
  if (!local(root, path) || !path.endsWith(".css")) {
    throw new Error("Expected a local CSS entry.")
  }
  const key = JSON.stringify([root, path])
  const existing = themes.get(key)
  if (existing && current(existing)) {
    return existing
  }
  const theme = await compile(root, path)
  if (themes.size >= 8) {
    themes.delete(themes.keys().next().value ?? "")
  }
  themes.set(key, theme)
  return theme
}
