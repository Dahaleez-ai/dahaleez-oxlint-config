import type { Context, ESTree, VisitorWithHooks } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { stylesheets } from "./stylesheet-files.ts"
import type { Stylesheets, StylesheetImport } from "./stylesheet-files.ts"

const graphs = new WeakMap<ESTree.Program, Stylesheets>()

export const forStylesheets = (
  context: Context,
  inspect: (graph: Stylesheets) => void
): VisitorWithHooks => {
  const imports: Array<StylesheetImport> = []
  let external = false
  const add = (source: ESTree.Node): void => {
    const path = staticString(source)
    if (path === undefined || !path.endsWith(".css")) {
      return
    }
    if (/^\.\.?\//u.test(path) && !/[?#\\:]/u.test(path)) {
      imports.push({ source, path })
    } else {
      external = true
    }
  }
  return {
    before() {
      imports.length = 0
      external = false
      return context.sourceCode.text.includes(".css")
    },
    ImportDeclaration(node) {
      if (
        node.importKind !== "type" &&
        (node.specifiers.length === 0 ||
          node.specifiers.some(
            (specifier) =>
              specifier.type !== "ImportSpecifier" ||
              specifier.importKind !== "type"
          ))
      ) {
        add(node.source)
      }
    },
    ImportExpression(node) {
      add(node.source)
    },
    "Program:exit"() {
      if (imports.length === 0) {
        return
      }
      const ast = context.sourceCode.ast
      const cached = graphs.get(ast)
      if (cached) {
        inspect(cached)
        return
      }
      const graph = stylesheets(context.cwd, context.filename, imports)

      const result = {
        files: graph.files,
        complete: graph.complete && !external,
      }
      graphs.set(ast, result)
      inspect(result)
    },
  }
}
