import type { Context } from "@oxlint/plugins"

import { definition } from "./stylesheet-checks.ts"
import { stylesheets } from "./stylesheet-files.ts"
import type { StylesheetImport } from "./stylesheet-files.ts"

type Inventory = ReadonlySet<string> | "absent" | "incomplete"

export const importedVariables = (context: Context): Inventory => {
  const imports: Array<StylesheetImport> = []
  for (const entry of context.sourceCode.ast.body) {
    if (entry.type !== "ImportDeclaration" || entry.importKind === "type") {
      continue
    }
    const path = entry.source.value
    if (/\.css(?:$|[?#])/u.test(path)) {
      if (!/^\.\.?\/[^?#]+\.css$/u.test(path)) {
        return "incomplete"
      }
      imports.push({ source: entry.source, path })
    }
  }
  if (imports.length === 0) {
    return "absent"
  }
  const graph = stylesheets(context.cwd, context.filename, imports)
  if (!graph.complete) {
    return "incomplete"
  }
  const names = new Set<string>()
  for (const { nodes } of graph.files) {
    for (const node of nodes) {
      const name = definition(node)
      if (name !== undefined) {
        names.add(name)
      }
    }
  }
  return names
}
