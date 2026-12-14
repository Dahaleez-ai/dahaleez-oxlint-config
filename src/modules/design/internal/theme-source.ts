import { existsSync, realpathSync, statSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path"

import { parse } from "postcss"
import { __unstable__loadDesignSystem as loadDesignSystem } from "tailwindcss"

import { addSelectors, readBoundedFile } from "./stylesheet-files.ts"

export type Compiler = Awaited<ReturnType<typeof loadDesignSystem>>

interface Sheet {
  readonly base: string
  readonly path: string
  readonly content: string
}

export interface CompiledTheme {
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

const compile = async (root: string, entry: string): Promise<CompiledTheme> => {
  const files = new Map<string, string>()
  const selectors = new Set<string>()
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
  return { compiler, selectors, files }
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
