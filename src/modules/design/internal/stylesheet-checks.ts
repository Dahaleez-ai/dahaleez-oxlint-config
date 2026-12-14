import { list } from "postcss"
import type { ChildNode, Declaration, Rule } from "postcss"

import type { Stylesheet } from "./stylesheet-files.ts"

type Problem = "gutter" | "hover" | "theme" | "variable" | "fallback" | "repeat"
type Report = (node: ChildNode, problem: Problem, name?: string) => void

const isRoot = (rule: Rule): boolean =>
  rule.selectors.some((selector) => /^(?:html|:root)$/iu.test(selector))

const declarations = (rule: Rule): Array<Declaration> =>
  rule.nodes.filter((child) => child.type === "decl")

const hoverMedia = (params: string): boolean =>
  list
    .comma(params)
    .every((query) =>
      query
        .split(/\s+or\s+/iu)
        .every(
          (condition) =>
            !/\bnot\b/iu.test(condition) &&
            /\(\s*(?:any-)?(?:hover(?:\s*:\s*hover)?|pointer\s*:\s*fine)\s*\)/iu.test(
              condition
            )
        )
    )

const guarded = (rule: Rule): boolean => {
  for (
    let parent = rule.parent;
    parent && parent.type !== "root";
    parent = parent.parent
  ) {
    if (
      parent.type === "atrule" &&
      parent.name.toLowerCase() === "media" &&
      hoverMedia(parent.params)
    ) {
      return true
    }
  }
  return false
}

const HOVER = /:hover(?![\w-])/iu
const ALTERNATIVE = /:(?:focus(?:-within|-visible)?|active)(?![\w-])/iu

// why: Nested selectors such as &:hover are meaningful only within their own parent.
const alternatives = (
  rules: ReadonlyArray<Rule>
): ReadonlyMap<Rule["parent"], ReadonlySet<string>> => {
  const targets = new Map<Rule["parent"], Set<string>>()
  for (const rule of rules) {
    if (!ALTERNATIVE.test(rule.selector) || declarations(rule).length === 0) {
      continue
    }
    const selectors = targets.get(rule.parent) ?? new Set<string>()
    for (const selector of rule.selectors) {
      if (ALTERNATIVE.test(selector) && !HOVER.test(selector)) {
        selectors.add(selector.replace(ALTERNATIVE, ":hover"))
      }
    }
    targets.set(rule.parent, selectors)
  }
  return targets
}

const hoverOnly = (
  rule: Rule,
  targets: ReadonlySet<string> | undefined
): boolean =>
  HOVER.test(rule.selector) &&
  !guarded(rule) &&
  rule.selectors.some(
    (selector) =>
      HOVER.test(selector) &&
      !/[\\[(]/u.test(selector) &&
      targets?.has(selector.replace(HOVER, ":hover")) !== true
  )

const scrolls = (decl: Declaration): boolean =>
  /^(?:(?:auto|visible|scroll|hidden|clip)\s+)?(?:auto|scroll)$/iu.test(
    decl.value
  )

const REPEAT = /^(?:repeat(?:-x|-y)?|no-repeat|round|space)$/iu
const POSITION =
  /^(?:center|left|right|top|bottom|fixed|local|scroll|auto|cover|contain|(?:border|content|padding)-box|\/|[-+.\d][\w.%+-]*)$/iu

const background = (
  decls: ReadonlyArray<Declaration>,
  report: Report
): void => {
  const image = decls.find(
    (decl) =>
      /^background(?:-image)?$/iu.test(decl.prop) &&
      /\burl\(/iu.test(decl.value)
  )
  if (
    !image ||
    list.comma(image.value).length !== 1 ||
    /\bvar\(/iu.test(image.value)
  ) {
    return
  }
  const shorthand = decls
    .filter((decl) => decl.prop.toLowerCase() === "background")
    .flatMap((decl) => list.space(decl.value))
    .filter((word) => !/^url\(/iu.test(word))
  if (
    !decls.some(
      (decl) =>
        decl.prop.toLowerCase() === "background-color" &&
        decl.value !== "transparent"
    ) &&
    shorthand.every(
      (word) =>
        REPEAT.test(word) ||
        word === "transparent" ||
        word.split("/").every((part) => part === "" || POSITION.test(part))
    )
  ) {
    report(image, "fallback")
  }
  if (
    !decls.some((decl) => decl.prop.toLowerCase() === "background-repeat") &&
    !shorthand.some((word) => REPEAT.test(word))
  ) {
    report(image, "repeat")
  }
}

const variables = (
  decl: Declaration,
  known: ReadonlySet<string>,
  report: Report
): void => {
  if (!/\bvar\(/iu.test(decl.value) || /\burl\(/iu.test(decl.value)) {
    return
  }
  const value = decl.value.replaceAll(
    /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gu,
    ""
  )
  const reported = new Set<string>()
  for (const [, name] of value.matchAll(/\bvar\(\s*(--[\w-]+)\s*\)/giu)) {
    if (name !== undefined && !known.has(name) && !reported.has(name)) {
      report(decl, "variable", name)
      reported.add(name)
    }
  }
}

const themeEntry = (node: ChildNode): boolean =>
  node.type === "comment" ||
  (node.type === "atrule" && node.name === "keyframes") ||
  (node.type === "decl" && node.prop.startsWith("--") && node.prop.length > 2)

export const definition = (node: ChildNode): string | undefined => {
  if (node.type === "decl" && node.prop.startsWith("--")) {
    return node.prop
  }
  if (
    node.type === "atrule" &&
    node.name === "property" &&
    node.nodes?.some(
      (child) => child.type === "decl" && child.prop === "initial-value"
    ) === true
  ) {
    return node.params
  }
  return undefined
}

const hasGutter = (node: ChildNode): boolean =>
  node.type === "rule" &&
  isRoot(node) &&
  declarations(node).some(
    (decl) =>
      decl.prop.toLowerCase() === "scrollbar-gutter" &&
      /(?:^|\s)stable(?:\s|$)/iu.test(decl.value)
  )

const checkTheme = (node: ChildNode, report: Report): void => {
  if (node.type !== "atrule" || node.name !== "theme") {
    return
  }
  for (const child of node.nodes ?? []) {
    if (!themeEntry(child)) {
      report(child, "theme")
    }
  }
}

const inspect = (
  file: Stylesheet,
  known: ReadonlySet<string> | undefined,
  stable: boolean,
  report: Report
): void => {
  const targets = alternatives(
    file.nodes.filter((node) => node.type === "rule")
  )
  for (const node of file.nodes) {
    checkTheme(node, report)
    if (node.type === "decl" && known) {
      variables(node, known, report)
    }
    if (node.type !== "rule") {
      continue
    }
    const decls = declarations(node)
    if (decls.length > 0 && hoverOnly(node, targets.get(node.parent))) {
      report(node, "hover")
    }
    if (!stable && isRoot(node)) {
      const overflow = decls.findLast((decl) =>
        /^(?:overflow|overflow-y|overflow-block)$/iu.test(decl.prop)
      )
      if (overflow && scrolls(overflow)) {
        report(overflow, "gutter")
      }
    }
    background(decls, report)
  }
}

export const inspectStylesheets = (
  files: ReadonlyArray<Stylesheet>,
  defined: ReadonlyArray<string> | undefined,
  complete: boolean,
  emit: (
    file: Stylesheet,
    node: ChildNode,
    problem: Problem,
    name?: string
  ) => void
): void => {
  const known = complete ? new Set(defined) : undefined
  const stable = files.some((file) =>
    file.nodes.some((node) => hasGutter(node))
  )
  if (known) {
    for (const file of files) {
      for (const node of file.nodes) {
        const name = definition(node)
        if (name !== undefined) {
          known.add(name)
        }
      }
    }
  }
  for (const file of files) {
    inspect(file, known, stable, (node, problem, name) =>
      emit(file, node, problem, name)
    )
  }
}
