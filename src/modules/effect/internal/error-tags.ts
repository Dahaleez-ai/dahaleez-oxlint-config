import { createRequire } from "node:module"

import type { Node, ParseResult, parseSync } from "oxc-parser"

const require = createRequire(import.meta.url)

const factoryName = (
  path: string,
  name: string | null,
  kind: string,
  local: string
): string | undefined => {
  if (path === "effect") {
    if (name === "Schema") {
      return `${local}.TaggedError`
    }
    if (kind === "NamespaceObject") {
      return `${local}.Schema.TaggedError`
    }
  }
  if (path === "effect/Schema") {
    if (name === "TaggedError") {
      return local
    }
    if (kind === "NamespaceObject") {
      return `${local}.TaggedError`
    }
  }
  return undefined
}

const factories = (source: ParseResult): ReadonlySet<string> => {
  const names = new Set<string>()
  for (const item of source.module.staticImports) {
    for (const { localName, importName, isType } of item.entries) {
      if (isType) {
        continue
      }
      const name = factoryName(
        item.moduleRequest.value,
        importName.name,
        importName.kind,
        localName.value
      )
      if (name !== undefined) {
        names.add(name)
      }
    }
  }
  return names
}

const member = (node: Node): string | undefined => {
  if (node.type === "Identifier") {
    return node.name
  }
  if (node.type !== "MemberExpression") {
    return undefined
  }
  const key = node.property
  const name = key.type === "Literal" ? key.value : undefined
  const property = key.type === "Identifier" && !node.computed ? key.name : name
  const owner = member(node.object)
  return owner !== undefined && typeof property === "string"
    ? `${owner}.${property}`
    : undefined
}

const classes = (node: Node): ReadonlyArray<Node> => {
  if (
    node.type === "ExportDefaultDeclaration" ||
    node.type === "ExportNamedDeclaration"
  ) {
    return node.declaration ? classes(node.declaration) : []
  }
  if (node.type === "VariableDeclaration") {
    return node.declarations.flatMap((item) => (item.init ? [item.init] : []))
  }
  return [node]
}

const tagOf = (node: Node, names: ReadonlySet<string>): string | undefined => {
  if (node.type !== "ClassDeclaration" && node.type !== "ClassExpression") {
    return undefined
  }
  const call = node.superClass
  if (
    call?.type !== "CallExpression" ||
    call.callee.type !== "CallExpression" ||
    !names.has(member(call.callee.callee) ?? "")
  ) {
    return undefined
  }
  const tag = call.arguments[0]
  if (tag?.type === "TemplateLiteral" && tag.expressions.length === 0) {
    return tag.quasis[0]?.value.cooked ?? undefined
  }
  return tag?.type === "Literal" && typeof tag.value === "string"
    ? tag.value
    : undefined
}

/** Check module-level tagged errors together once per deployable project. No state is shared between Oxlint workers. */
export const assertUniqueErrorTags = (
  files: Iterable<readonly [path: string, source: string]>
): void => {
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- Load the parser only when checking a project.
  const parser: { readonly parseSync: typeof parseSync } = require("oxc-parser")
  const owners = new Map<string, string>()
  for (const [path, source] of files) {
    const parsed = parser.parseSync(path, source)
    if (parsed.errors.length > 0) {
      throw new Error(
        `Cannot check error tags in ${path}. Fix the syntax error first.`
      )
    }
    const names = factories(parsed)
    for (const item of parsed.program.body.flatMap((statement) =>
      classes(statement)
    )) {
      const tag = tagOf(item, names)
      if (tag === undefined) {
        continue
      }
      const first = owners.get(tag)
      if (first !== undefined) {
        throw new Error(
          `@dahaleez/effect/unique-error-tags: ${tag} occurs in ${first} and ${path}. Share the error class or choose a distinct namespace.`
        )
      }
      owners.set(tag, path)
    }
  }
}
