import { resolve } from "node:path"

import type { Rule } from "postcss"
import parseSelector from "postcss-selector-parser"

import { stylesheets } from "./stylesheet-files.ts"
import type { Stylesheet } from "./stylesheet-files.ts"

export interface GlobalCss {
  readonly entries?: ReadonlyArray<string>
  readonly allowFiles?: ReadonlyArray<string>
  readonly protectedClasses?: ReadonlyArray<string>
  readonly protectedAttributes?: ReadonlyArray<string>
}

const marked = (selector: string, options: GlobalCss): boolean => {
  const attributes = new Set([
    "data-slot",
    "data-component",
    ...(options.protectedAttributes ?? []),
  ])
  let found = false
  try {
    const root = parseSelector().astSync(selector)
    root.walk((node) => {
      if (node.type === "pseudo" && node.value.toLowerCase() === ":not") {
        node.removeAll()
      } else if (
        node.type === "attribute" &&
        attributes.has(node.attribute.toLowerCase())
      ) {
        found = true
      } else if (
        node.type === "class" &&
        options.protectedClasses?.includes(node.value) === true
      ) {
        found = true
      }
    })
  } catch {
    return /\[\s*data-(?:slot|component)\b/iu.test(selector)
  }
  return found
}

const hasStyles = (rule: Rule): boolean => {
  let styles = false
  rule.walk((node) => {
    if (
      node.type === "decl" ||
      (node.type === "atrule" && node.name === "apply")
    ) {
      styles = true
      return false
    }
    return undefined
  })
  return styles
}

export const globalFindings = <T>(
  file: Stylesheet<T>,
  options: GlobalCss
): ReadonlyArray<string> => {
  if (
    options.allowFiles?.some(
      (name) => name.replace(/^\.\//u, "") === file.path
    ) === true
  ) {
    return []
  }
  const findings: Array<string> = []
  for (const node of file.nodes) {
    if (
      node.type !== "rule" ||
      !marked(node.selector, options) ||
      !hasStyles(node)
    ) {
      continue
    }
    const start = node.source?.start
    if (start) {
      findings.push(
        `${file.path}:${start.line}:${start.column} ${node.selector}`
      )
    }
  }
  return findings
}

/** Lint CSS loaded by the app shell even when it has no JavaScript import. */
export const checkGlobalEntries = (cwd: string, options: GlobalCss): void => {
  const entries = options.entries ?? []
  if (entries.length === 0) {
    return
  }
  const paths = entries.map((path) => ({
    source: path,
    path: resolve(cwd, path),
  }))
  const graph = stylesheets(cwd, "index.ts", paths)
  for (const entry of entries) {
    if (
      !graph.files.some(
        (file) => resolve(cwd, file.path) === resolve(cwd, entry)
      )
    ) {
      throw new Error(
        `Cannot read global CSS entry ${entry}. Use a local, parseable stylesheet within the read limits.`
      )
    }
  }
  const failures = graph.files.flatMap((file) => globalFindings(file, options))
  if (failures.length > 0) {
    throw new Error(
      `@dahaleez/design/no-global-component-styles: Move component overrides into their owning components or an approved stylesheet.\n${failures.join("\n")}`
    )
  }
}
