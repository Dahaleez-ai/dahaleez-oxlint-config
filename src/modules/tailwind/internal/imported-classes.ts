import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readSync,
  realpathSync,
  statSync,
} from "node:fs"
import { createRequire } from "node:module"
import { dirname, extname, isAbsolute, relative, resolve, sep } from "node:path"

import type { Context, ESTree } from "@oxlint/plugins"
import type {
  Node,
  ObjectExpression,
  ParseResult,
  parseSync,
  Program,
} from "oxc-parser"

import { memberName, unwrapChain } from "../../../lib/ast.ts"
import { importOf } from "../../../lib/imports.ts"
import { classBinding } from "./classes.ts"

type ClassValue = string | ReadonlyMap<string, ClassValue>
type Values = ReadonlyMap<string, ClassValue | undefined>

const MAX_FILES = 16
const MAX_BYTES = 64 * 1024
const MAX_DEPTH = 12
const MAX_CONCAT_LENGTH = 4096

interface ExportedClass {
  readonly value: ClassValue
  readonly checkedAtDeclaration: boolean
}

type Exports = ReadonlyMap<string, ExportedClass | undefined>

const candidates = (path: string): ReadonlyArray<string> => {
  const extension = extname(path)
  if (extension === "") {
    return [".ts", ".tsx", ".js", ".jsx"].map((suffix) => path + suffix)
  }
  if (
    !/^\.(?:[cm]?[jt]s|[jt]sx)$/u.test(extension) ||
    /\.d\.[cm]?ts$/u.test(path)
  ) {
    return []
  }
  const source = path.replace(/js(x?)$/u, "ts$1")
  if (source === path) {
    return [path]
  }
  return extension === ".js" ? [path, source, `${source}x`] : [path, source]
}

const localFile = (context: Context, source: string): string | undefined => {
  const { cwd, filename } = context
  const path = resolve(dirname(resolve(cwd, filename)), source)
  const name = relative(cwd, path)
  if (
    isAbsolute(name) ||
    name === ".." ||
    name.startsWith(`..${sep}`) ||
    name.split(sep).includes("node_modules")
  ) {
    return undefined
  }
  const [file, other] = candidates(path).filter(
    (candidate) =>
      statSync(candidate, { throwIfNoEntry: false })?.isFile() === true
  )
  if (file === undefined || other !== undefined) {
    return undefined
  }
  const canonical = realpathSync(file)
  return canonical === resolve(realpathSync(cwd), relative(cwd, file))
    ? canonical
    : undefined
}

const read = (path: string): string | undefined => {
  const file = openSync(
    path,
    constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW
  )
  try {
    const stat = fstatSync(file)
    if (!stat.isFile() || stat.size > MAX_BYTES) {
      return undefined
    }
    const bytes = Buffer.alloc(stat.size + 1)
    return readSync(file, bytes) === stat.size
      ? bytes.toString("utf8", 0, stat.size)
      : undefined
  } finally {
    closeSync(file)
  }
}

const valueOf = (
  node: Node,
  locals: Values,
  depth = 0
): ClassValue | undefined => {
  if (depth >= MAX_DEPTH) {
    return undefined
  }
  switch (node.type) {
    case "TSAsExpression":
    case "TSSatisfiesExpression":
    case "TSNonNullExpression":
    case "TSTypeAssertion":
      return valueOf(node.expression, locals, depth + 1)
    case "Identifier":
      return locals.get(node.name)
    case "Literal":
      return typeof node.value === "string" ? node.value : undefined
    case "TemplateLiteral":
      return node.expressions.length === 0
        ? (node.quasis[0]?.value.cooked ?? undefined)
        : undefined
    case "BinaryExpression": {
      if (node.operator !== "+") {
        return undefined
      }
      const left = valueOf(node.left, locals, depth + 1)
      const right = valueOf(node.right, locals, depth + 1)
      return typeof left === "string" &&
        typeof right === "string" &&
        left.length + right.length <= MAX_CONCAT_LENGTH
        ? left + right
        : undefined
    }
    case "ObjectExpression":
      return classMap(node, locals, depth + 1)
    default:
      return undefined
  }
}

const classMap = (
  node: ObjectExpression,
  locals: Values,
  depth: number
): ClassValue | undefined => {
  const map = new Map<string, ClassValue>()
  for (const part of node.properties) {
    if (part.type !== "Property" || part.kind !== "init" || part.method) {
      return undefined
    }
    const { key } = part
    const name =
      key.type === "Identifier" && !part.computed
        ? key.name
        : key.type === "Literal" && key.value
    const value = valueOf(part.value, locals, depth)
    if (
      typeof name !== "string" ||
      name === "__proto__" ||
      map.has(name) ||
      value === undefined
    ) {
      return undefined
    }
    map.set(name, value)
  }
  return map
}

const localValues = (program: Program): Values => {
  const locals = new Map<string, ClassValue | undefined>()
  for (const statement of program.body) {
    if (statement.type === "ExportDefaultDeclaration") {
      locals.set("default", valueOf(statement.declaration, locals))
      continue
    }
    const declaration =
      statement.type === "ExportNamedDeclaration"
        ? statement.declaration
        : statement
    if (
      declaration?.type !== "VariableDeclaration" ||
      declaration.kind !== "const"
    ) {
      continue
    }
    for (const { id, init } of declaration.declarations) {
      if (id.type !== "Identifier" || init === null) {
        continue
      }
      const value = valueOf(init, locals)
      if (value !== undefined) {
        locals.set(id.name, value)
      }
    }
  }
  return locals
}

interface LocalModule {
  readonly path: string
  readonly result: ParseResult
  readonly exports: ReadonlyMap<string, string | undefined>
}

const parse = (
  cwd: string,
  path: string,
  text: string
): LocalModule | undefined => {
  const require = createRequire(import.meta.url)
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- Defer the native parser until a relative import needs inspection.
  const parser: { readonly parseSync: typeof parseSync } = require("oxc-parser")
  const result = parser.parseSync(path, text, {
    preserveParens: false,
    showSemanticErrors: true,
  })
  if (result.errors.length > 0) {
    return undefined
  }
  const bindings = new Map<string, string | undefined>()
  for (const { entries } of result.module.staticExports) {
    for (const { isType, moduleRequest, exportName, localName } of entries) {
      if (isType || (moduleRequest !== null && exportName.name === null)) {
        continue
      }
      const name = exportName.name ?? "default"
      // why: TypeScript syntax permits duplicate export aliases. Neither binding is authoritative.
      const unresolved = moduleRequest !== null || bindings.has(name)
      bindings.set(name, unresolved ? undefined : (localName.name ?? "default"))
    }
  }
  return { path: relative(realpathSync(cwd), path), result, exports: bindings }
}

/** Each analysis has its own per-file budget so advisory reads cannot displace class checks. */
export const localModuleReader = <T>(
  inspect: (file: LocalModule) => T
): ((context: Context, source: string) => T | undefined) => {
  const files = new WeakMap<ESTree.Program, Map<string, T | undefined>>()
  return (context, source) => {
    if (!/^\.\.?\/[^?#:\\]+$/u.test(source)) {
      return undefined
    }
    const root = context.sourceCode.ast
    const cache = files.get(root) ?? new Map<string, T | undefined>()
    if (cache.has(source) || cache.size >= MAX_FILES) {
      return cache.get(source)
    }
    files.set(root, cache)
    cache.set(source, undefined)
    try {
      const path = localFile(context, source)
      if (path === undefined) {
        return undefined
      }
      const text = read(path)
      const file =
        text === undefined ? undefined : parse(context.cwd, path, text)
      const value = file === undefined ? undefined : inspect(file)
      cache.set(source, value)
      return value
    } catch {
      return undefined
    }
  }
}

const load = localModuleReader<Exports>(({ result, exports }) => {
  const locals = localValues(result.program)
  const values = new Map<string, ExportedClass>()
  for (const [name, local] of exports) {
    if (local !== undefined) {
      const value = locals.get(local)
      if (value !== undefined) {
        values.set(name, { value, checkedAtDeclaration: classBinding(local) })
      }
    }
  }
  return values
})

/** Resolve only direct relative imports. Never evaluate a module or follow re-exports. */
export const importedClass = (
  context: Context,
  node: ESTree.Node,
  mode: "element" | "declaration" = "element"
): string | undefined => {
  const keys: Array<string> = []
  let base = unwrapChain(node)
  while (base.type === "MemberExpression") {
    const key = memberName(base)
    if (key === undefined || keys.length >= MAX_DEPTH) {
      return undefined
    }
    keys.unshift(key)
    base = unwrapChain(base.object)
  }
  if (base.type !== "Identifier") {
    return undefined
  }
  const binding = importOf(context, base)
  if (!binding || binding.typeOnly) {
    return undefined
  }
  const name = binding.imported ?? keys.shift()
  if (name === undefined) {
    return undefined
  }
  const entry = load(context, binding.source)?.get(name)
  if (
    entry === undefined ||
    (mode === "declaration" && entry.checkedAtDeclaration)
  ) {
    return undefined
  }
  let value: ClassValue | undefined = entry.value
  for (const key of keys) {
    if (typeof value === "string") {
      return undefined
    }
    value = value?.get(key)
  }
  return typeof value === "string" ? value : undefined
}
