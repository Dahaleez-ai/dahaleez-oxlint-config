import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readSync,
  realpathSync,
  statSync,
} from "node:fs"
import { dirname, isAbsolute, relative, resolve, sep } from "node:path"

import type { Context, ESTree } from "@oxlint/plugins"
import { parse } from "postcss"
import type { ChildNode } from "postcss"

export interface StylesheetImport<T = ESTree.Node> {
  readonly source: T
  readonly path: string
}

export interface Stylesheet<T = ESTree.Node> extends StylesheetImport<T> {
  readonly nodes: ReadonlyArray<ChildNode>
}

export interface Stylesheets<T = ESTree.Node> {
  readonly files: ReadonlyArray<Stylesheet<T>>
  readonly complete: boolean
}

const MAX_FILES = 32
const MAX_BYTES = 256 * 1024
const MAX_TOTAL_BYTES = 1024 * 1024

const local = (root: string, path: string): boolean => {
  const name = relative(root, path)
  return (
    !isAbsolute(name) &&
    name !== ".." &&
    !name.startsWith(`..${sep}`) &&
    !name.split(sep).includes("node_modules") &&
    name.endsWith(".css")
  )
}

export const readBoundedFile = (
  path: string,
  remaining: number
): Buffer | undefined => {
  const stat = statSync(path)
  if (!stat.isFile() || stat.size > Math.min(MAX_BYTES, remaining)) {
    return undefined
  }
  const file = openSync(
    path,
    constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW
  )
  try {
    const opened = fstatSync(file)
    if (
      !opened.isFile() ||
      opened.dev !== stat.dev ||
      opened.ino !== stat.ino
    ) {
      return undefined
    }
    const buffer = Buffer.alloc(stat.size + 1)
    return readSync(file, buffer) === stat.size
      ? buffer.subarray(0, stat.size)
      : undefined
  } finally {
    closeSync(file)
  }
}

const flatten = (
  children: ReadonlyArray<ChildNode>,
  nodes: Array<ChildNode>,
  depth = 0
): boolean => {
  if (depth > 48) {
    return false
  }
  for (const child of children) {
    nodes.push(child)
    if (
      (child.type === "rule" || child.type === "atrule") &&
      child.nodes &&
      !flatten(child.nodes, nodes, depth + 1)
    ) {
      return false
    }
  }
  return true
}

// why: A conditional import can itself guard hover. Leave those styles opaque.
const cssImport = (params: string): string | undefined => {
  const target = params.replace(/\s+layer(?:\([\w.-]+\))?$/iu, "")
  const url = /^url\((.*)\)$/isu.exec(target)?.[1]?.trim()
  const quoted = /^(["'])([^"']+)\1$/u.exec(url ?? target)
  const path = quoted?.[2] ?? url
  return path !== undefined &&
    path.endsWith(".css") &&
    !/^[\\/]|[:?#\\'"]/u.test(path)
    ? path
    : undefined
}

const enqueueImports = <T>(
  nodes: ReadonlyArray<ChildNode>,
  origin: StylesheetImport<T>,
  pending: Array<StylesheetImport<T>>
): boolean => {
  let complete = true
  for (const node of nodes) {
    if (node.type !== "atrule") {
      continue
    }
    if (node.name === "reference") {
      complete = false
    }
    if (node.name.toLowerCase() === "import") {
      const path = cssImport(node.params)
      if (path === undefined || pending.length >= MAX_FILES) {
        complete = false
      } else {
        pending.push({
          source: origin.source,
          path: resolve(dirname(origin.path), path),
        })
      }
    }
  }
  return complete
}

/** Read a fresh, bounded graph per linted module. Unreadable imports leave token definitions open. */
export const stylesheets = <T>(
  cwd: string,
  filename: string,
  imports: ReadonlyArray<StylesheetImport<T>>
): Stylesheets<T> => {
  const files: Array<Stylesheet<T>> = []
  const seen = new Set<string>()
  let remaining = MAX_TOTAL_BYTES
  let complete = imports.length <= MAX_FILES
  let root: string
  try {
    root = realpathSync(cwd)
  } catch {
    return { files, complete: false }
  }

  const pending = imports.slice(0, MAX_FILES).map(({ source, path }) => ({
    source,
    path: resolve(dirname(resolve(cwd, filename)), path),
  }))
  for (const { source, path } of pending) {
    try {
      if (!local(cwd, path)) {
        complete = false
        continue
      }
      const canonical = realpathSync(path)
      if (!local(root, canonical)) {
        complete = false
        continue
      }
      if (seen.has(canonical)) {
        continue
      }
      seen.add(canonical)
      const css = readBoundedFile(canonical, remaining)
      if (!css) {
        complete = false
        continue
      }
      remaining -= css.byteLength
      // why: PostCSS must never follow a sourceMappingURL from project CSS.
      const sheet = parse(css, { from: canonical, map: false })
      const nodes: Array<ChildNode> = []
      if (!flatten(sheet.nodes, nodes)) {
        complete = false
        continue
      }
      files.push({
        source,
        path: relative(cwd, path).split(sep).join("/"),
        nodes,
      })
      if (!enqueueImports(sheet.nodes, { source, path }, pending)) {
        complete = false
      }
    } catch {
      complete = false
    }
  }
  return { files, complete }
}

export const addSelectors = (names: Set<string>, selector: string): void => {
  for (const match of selector
    .replaceAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gu, "")
    .matchAll(/\.([a-zA-Z_-][\w-]*)/gu)) {
    if (match[1] !== undefined) {
      names.add(match[1])
    }
  }
}

export const externalClasses = (
  context: Context,
  paths: ReadonlyArray<string>
): ReadonlySet<string> => {
  const source = context.sourceCode.ast
  const imports: Array<StylesheetImport> = paths.map((path) => ({
    path: resolve(context.cwd, path),
    source,
  }))
  for (const node of source.body) {
    if (
      node.type === "ImportDeclaration" &&
      node.importKind !== "type" &&
      /^\.\.?\/[^?#]+\.css$/u.test(node.source.value) &&
      !node.source.value.endsWith(".module.css")
    ) {
      imports.push({ source: node.source, path: node.source.value })
    }
  }
  const names = new Set<string>()
  if (imports.length === 0) {
    return names
  }
  for (const file of stylesheets(context.cwd, context.filename, imports)
    .files) {
    for (const node of file.nodes) {
      if (node.type === "rule") {
        addSelectors(names, node.selector)
      }
    }
  }
  return names
}
