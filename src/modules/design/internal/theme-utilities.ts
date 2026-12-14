import { existsSync } from "node:fs"
import { dirname, join, relative, resolve, sep, isAbsolute } from "node:path"

import type {
  Context,
  Diagnostic,
  ESTree,
  RuleOptionsSchema,
  VisitorWithHooks,
} from "@oxlint/plugins"
import { createSyncFn } from "synckit"

import { isPlainObject } from "../../../lib/decode.ts"
import { importedMember } from "../../../lib/imports.ts"
import {
  classTexts,
  classVisitor,
} from "../../tailwind/internal/class-values.ts"
import type { ClassText } from "../../tailwind/internal/class-values.ts"
import {
  CLASS_ATTRIBUTE,
  classBinding,
  isClassBuilderCall,
} from "../../tailwind/internal/classes.ts"
import { contractValue } from "./contract-values.ts"
import { forPresentation, presentationValues } from "./presentation.ts"
import { recipeClasses } from "./readable-class.ts"
import { readBoundedFile } from "./stylesheet-files.ts"
import type { Candidate, inspectTheme, Match } from "./theme-worker.ts"
import { incomplete, tokenKind } from "./token-kinds.ts"
import { utility } from "./utilities.ts"

const cva = new Set(["cva"])
const strings = { type: "array", items: { type: "string" } } as const
export const tokenSchema: RuleOptionsSchema = [
  {
    type: "object",
    additionalProperties: false,
    properties: {
      allow: strings,
      stylesheets: strings,
      families: { type: "object", additionalProperties: strings },
      replace: { type: "object", additionalProperties: { type: "string" } },
      theme: { anyOf: [{ type: "string", minLength: 1 }, { enum: [false] }] },
    },
  },
]

const entries = [
  "tailwind.css",
  "globals.css",
  "global.css",
  "index.css",
  "app.css",
  "styles.css",
  "style.css",
  "main.css",
  "app/globals.css",
  "styles/globals.css",
  "styles/tailwind.css",
]
const roots = new WeakMap<ESTree.Program, string | null>()

const isEntry = (path: string): boolean => {
  if (!existsSync(path)) {
    return false
  }
  try {
    const text = readBoundedFile(path, 256 * 1024)?.toString("utf8") ?? ""
    return /@import\s+(?:url\(\s*)?["']tailwindcss(?:\/(?:index|theme|utilities)(?:\.css)?)?["']/u.test(
      text.replaceAll(/\/\*[\s\S]*?\*\//gu, "")
    )
  } catch {
    return false
  }
}

const discover = (context: Context): string | null => {
  const { cwd, filename } = context
  let dir = dirname(resolve(cwd, filename))
  const name = relative(cwd, dir)
  if (name === ".." || name.startsWith(`..${sep}`) || isAbsolute(name)) {
    return null
  }
  for (;;) {
    const directory = dir
    const files = entries.flatMap((file) => {
      const path = join(directory, file)
      return isEntry(path) ? [path] : []
    })
    if (files.length > 0) {
      return files.length === 1 ? (files[0] ?? null) : null
    }
    if (dir === cwd || dirname(dir) === dir) {
      return null
    }
    dir = dirname(dir)
  }
}

export const themeEntry = (context: Context): string | null => {
  const [options] = context.options
  if (isPlainObject(options) && "theme" in options) {
    if (options["theme"] === false) {
      return null
    }
    if (typeof options["theme"] === "string") {
      return resolve(context.cwd, options["theme"])
    }
  }
  const ast = context.sourceCode.ast
  const cached = roots.get(ast)
  if (cached !== undefined) {
    return cached
  }
  const path = discover(context)
  roots.set(ast, path)
  return path
}

type Results = Awaited<ReturnType<typeof inspectTheme>>
type Sync = (...params: Parameters<typeof inspectTheme>) => Results
let compile: Sync | undefined

export const analyzeTheme = (
  cwd: string,
  entry: string,
  items: ReadonlyArray<Candidate>
): Results => {
  try {
    compile ??= createSyncFn<typeof inspectTheme>(
      new URL("./theme-worker.js", import.meta.url),
      { timeout: 5000, execArgv: [] }
    )
    return compile(cwd, entry, items)
  } catch (error) {
    return error instanceof Error ? error.message : "Theme worker failed."
  }
}

interface Input extends Candidate {
  readonly node: ESTree.Node
}

const results = new WeakMap<ESTree.Program, Map<string, Results>>()

const analyze = (
  context: Context,
  entry: string,
  items: ReadonlyArray<Input>
): Results => {
  const root = context.sourceCode.ast
  const cache = results.get(root) ?? new Map<string, Results>()
  results.set(root, cache)
  const previous = cache.get(entry)
  if (previous !== undefined) {
    return previous
  }
  const batch = new Map<string, Candidate>()
  for (const { token, base, variants, kind } of items) {
    if (token.length <= 512 && batch.size < 4096) {
      batch.set(token, { token, base, variants, kind })
    }
  }
  const output = analyzeTheme(context.cwd, entry, [...batch.values()])
  cache.set(entry, output)
  return output
}

type Check = (item: Input, match: Match | undefined) => Diagnostic | undefined

/** Share one compiler batch per program and theme across the two token rules. */
export const themeUtilities = (
  context: Context,
  check: Check,
  before: () => boolean,
  unavailable?: (message: string) => void
): VisitorWithHooks => {
  const seen = new Map<ESTree.Node, Set<string>>()
  const items: Array<Input> = []
  const collect = (parts: ReadonlyArray<ClassText>): void => {
    for (const { node, text } of parts) {
      const tokens = seen.get(node) ?? new Set<string>()
      seen.set(node, tokens)
      for (const token of text.match(/\S+/gu) ?? []) {
        if (tokens.has(token) || incomplete(node, token)) {
          continue
        }
        tokens.add(token)
        const item = utility(node, token)
        items.push({ ...item, kind: tokenKind(item.base) })
      }
    }
  }
  const declarations = classVisitor(context, collect)
  const bindings: Array<ESTree.VariableDeclarator> = []
  const styles = new Set<ESTree.Node>()
  const props = forPresentation(context, (_tag, name, value) => {
    if (CLASS_ATTRIBUTE.test(name)) {
      collect(classTexts(context, [value], "declaration"))
    } else if (name === "style") {
      for (const part of presentationValues(context, value)) {
        styles.add(part)
      }
    }
  })
  return {
    ...props,
    VariableDeclarator(node) {
      if (node.id.type === "Identifier" && classBinding(node.id.name)) {
        bindings.push(node)
      }
    },
    CallExpression(node) {
      props.CallExpression?.(node)
      if (
        isClassBuilderCall(context, node) ||
        importedMember(context, node.callee, cva) === "cva"
      ) {
        const values = recipeClasses(context, node) ?? node.arguments
        collect(classTexts(context, values, "declaration"))
      }
    },
    before() {
      items.length = 0
      bindings.length = 0
      styles.clear()
      seen.clear()
      return (
        before() &&
        /class|style|\bcn\s*\(|clsx|classnames|cva|tailwind-merge|class-variance-authority|tailwind-variants/iu.test(
          context.sourceCode.text
        )
      )
    },
    "Program:exit"() {
      for (const node of bindings) {
        if (node.init && !styles.has(contractValue(context, node.init))) {
          declarations.VariableDeclarator?.(node)
        }
      }
      if (!items.length) {
        return
      }
      const entry = themeEntry(context)
      const analysis =
        entry === null ? undefined : analyze(context, entry, items)
      if (typeof analysis === "string") {
        unavailable?.(analysis)
      }
      for (const item of items) {
        const report = check(
          item,
          typeof analysis === "string" ? undefined : analysis?.get(item.token)
        )
        if (report) {
          context.report(report)
        }
      }
      items.length = 0
      bindings.length = 0
      styles.clear()
      seen.clear()
    },
  }
}
