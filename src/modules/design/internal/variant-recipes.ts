import type { Node, ParseResult } from "oxc-parser"

export type Bindings = Map<string, Node>
export type Choices = ReadonlyMap<string, ReadonlyArray<string>>

export const resolve = (bindings: Bindings, input?: Node): Node | undefined => {
  let node = input
  for (let depth = 0; depth < 16; depth++) {
    if (node?.type === "Identifier" && bindings.has(node.name)) {
      node = bindings.get(node.name)
    } else if (
      node?.type === "TSAsExpression" ||
      node?.type === "TSNonNullExpression" ||
      node?.type === "TSSatisfiesExpression" ||
      node?.type === "TSTypeAssertion"
    ) {
      node = node.expression
    } else {
      return node
    }
  }
  return undefined
}

export const key = (node: Node, computed: boolean): string | undefined => {
  if (!computed && node.type === "Identifier") {
    return node.name
  }
  if (
    node.type === "Literal" &&
    (typeof node.value === "string" || typeof node.value === "number")
  ) {
    return String(node.value)
  }
  return undefined
}

export const fields = (
  object?: Node
): ReadonlyMap<string, Node> | undefined => {
  if (object?.type !== "ObjectExpression") {
    return undefined
  }
  const result = new Map<string, Node>()
  for (const part of object.properties) {
    if (part.type !== "Property" || part.kind !== "init" || part.method) {
      return undefined
    }
    const name = key(part.key, part.computed)
    if (
      name === undefined ||
      name === "" ||
      name === "__proto__" ||
      result.has(name)
    ) {
      return undefined
    }
    result.set(name, part.value)
  }
  return result
}

const globals = (result: ParseResult): Bindings => {
  const bindings: Bindings = new Map()
  for (const item of result.program.body) {
    if (item.type === "ExportDefaultDeclaration") {
      bindings.set("default", item.declaration)
    }
    const node =
      item.type === "ExportNamedDeclaration" ||
      item.type === "ExportDefaultDeclaration"
        ? item.declaration
        : item
    if (node?.type === "FunctionDeclaration" && node.id !== null) {
      bindings.set(node.id.name, node)
    } else if (node?.type === "VariableDeclaration" && node.kind === "const") {
      for (const { id, init } of node.declarations) {
        if (id.type === "Identifier" && init !== null) {
          bindings.set(id.name, init)
        }
      }
    }
  }
  return bindings
}

type Library = "cva" | "configFirst" | "join" | "component"

const libraries = (result: ParseResult): ReadonlyMap<string, Library> => {
  const names = new Map<string, Library>()
  for (const { moduleRequest, entries } of result.module.staticImports) {
    for (const { isType, importName, localName } of entries) {
      if (isType) {
        continue
      }
      const kind: string = importName.kind
      const add = (name: string, library: Library): void => {
        if (importName.name === name) {
          names.set(localName.value, library)
        } else if (kind === "NamespaceObject") {
          names.set(`${localName.value}.${name}`, library)
        }
      }
      switch (moduleRequest.value) {
        case "class-variance-authority":
          add("cva", "cva")
          add("cx", "join")
          break
        case "cva":
          add("cva", "configFirst")
          add("cx", "join")
          break
        case "tailwind-variants":
          add("tv", "configFirst")
          add("cn", "join")
          break
        case "react":
          add("forwardRef", "component")
          add("memo", "component")
          break
        case "clsx":
        case "classnames":
          if (kind === "Default" || importName.name === "clsx") {
            names.set(localName.value, "join")
          }
          break
        case "tailwind-merge":
          add("twMerge", "join")
          add("twJoin", "join")
          break
        default:
          if (importName.name === "cn") {
            names.set(localName.value, "join")
          }
      }
    }
  }
  return names
}

const reference = (node?: Node): string | undefined => {
  if (node?.type === "Identifier") {
    return node.name
  }
  if (node?.type === "MemberExpression" && node.object.type === "Identifier") {
    return `${node.object.name}.${key(node.property, node.computed)}`
  }
  return undefined
}

const recipe = (
  bindings: Bindings,
  names: ReadonlyMap<string, Library>,
  input: Node | undefined
): Choices | undefined => {
  const call = resolve(bindings, input)
  if (call?.type !== "CallExpression") {
    return undefined
  }
  const factory = names.get(reference(resolve(bindings, call.callee)) ?? "")
  if (factory !== "cva" && factory !== "configFirst") {
    return undefined
  }
  const config = fields(
    resolve(bindings, call.arguments[factory === "cva" ? 1 : 0])
  )
  const variants = fields(resolve(bindings, config?.get("variants")))
  const choices = new Map<string, ReadonlyArray<string>>()
  // why: Reusing a large object for every prop can multiply both the work and the message size.
  if (variants === undefined || variants.size > 32) {
    return undefined
  }
  for (const [name, value] of variants) {
    const options = fields(resolve(bindings, value))
    if (options !== undefined && options.size > 0 && options.size <= 64) {
      choices.set(name, [...options.keys()])
    }
  }
  return choices
}

export interface Recipes {
  readonly component: (name: string) => Node | undefined
  readonly choices: (name: string) => Choices | undefined
  readonly joins: (name: string) => boolean
}

/** Resolve only module-level constants and value imports. Never follow a re-export. */
export const variantRecipes = (result: ParseResult): Recipes => {
  const bindings = globals(result)
  const names = libraries(result)
  const cache = new Map<string, Choices | undefined>()
  return {
    component(name) {
      let component = resolve(bindings, bindings.get(name))
      for (let i = 0; i < 2 && component?.type === "CallExpression"; i++) {
        if (names.get(reference(component.callee) ?? "") !== "component") {
          return undefined
        }
        component = resolve(bindings, component.arguments[0])
      }
      return component
    },
    choices(name) {
      if (!cache.has(name)) {
        cache.set(name, recipe(bindings, names, bindings.get(name)))
      }
      return cache.get(name)
    },
    joins: (name) => names.get(name) === "join",
  }
}
