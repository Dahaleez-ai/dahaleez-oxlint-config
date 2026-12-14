import type { Context, ESTree } from "@oxlint/plugins"

import { stylesheets } from "./stylesheet-files.ts"
import type { StylesheetImport } from "./stylesheet-files.ts"

const variables = new WeakMap<ESTree.Program, ReadonlySet<string> | undefined>()

const definitions = (context: Context): ReadonlySet<string> | undefined => {
  const imports: Array<StylesheetImport> = []
  for (const entry of context.sourceCode.ast.body) {
    if (entry.type !== "ImportDeclaration" || entry.importKind === "type") {
      continue
    }
    const path = entry.source.value
    if (/\.css(?:$|[?#])/u.test(path)) {
      if (!/^\.\.?\/[^?#]+\.css$/u.test(path)) {
        return undefined
      }
      imports.push({ source: entry.source, path })
    }
  }
  if (imports.length === 0) {
    return undefined
  }
  const graph = stylesheets(context.cwd, context.filename, imports)
  if (!graph.complete) {
    return undefined
  }
  const names = new Set<string>()
  for (const { nodes } of graph.files) {
    for (const node of nodes) {
      if (node.type === "decl" && node.prop.startsWith("--")) {
        names.add(node.prop)
      }
    }
  }
  return names
}

/** Only closed CSS graphs can provide an inventory for the variable fallback check. */
export const importedVariables = (
  context: Context
): ReadonlySet<string> | undefined => {
  const root = context.sourceCode.ast
  if (!variables.has(root)) {
    variables.set(root, definitions(context))
  }
  return variables.get(root)
}
