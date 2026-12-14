import type { Context } from "@oxlint/plugins"
import type { CallExpression, Node } from "oxc-parser"

import { CLASS_ATTRIBUTE } from "../../tailwind/internal/classes.ts"
import { localModuleReader } from "../../tailwind/internal/imported-classes.ts"
import type { ComponentContract } from "./components.ts"
import { fields, key, resolve, variantRecipes } from "./variant-recipes.ts"
import type { Bindings, Choices, Recipes } from "./variant-recipes.ts"

interface Scope {
  readonly locals: Bindings
  readonly props: Map<string, string>
  readonly objects: Set<string>
}

const bind = (scope: Scope, input: Node): boolean => {
  const pattern = input.type === "AssignmentPattern" ? input.left : input
  if (pattern.type === "Identifier") {
    scope.objects.add(pattern.name)
    return true
  }
  if (pattern.type !== "ObjectPattern") {
    return false
  }
  for (const part of pattern.properties) {
    if (part.type === "RestElement") {
      if (part.argument.type !== "Identifier") {
        return false
      }
      scope.locals.set(part.argument.name, part)
      continue
    }
    const name = key(part.key, part.computed)
    const value =
      part.value.type === "AssignmentPattern" ? part.value.left : part.value
    if (name === undefined || value.type !== "Identifier") {
      return false
    }
    scope.props.set(value.name, name)
  }
  return true
}

const prop = (scope: Scope, input?: Node): string | undefined => {
  const node = resolve(scope.locals, input)
  if (node?.type === "Identifier") {
    return scope.props.get(node.name)
  }
  if (
    node?.type === "MemberExpression" &&
    node.object.type === "Identifier" &&
    scope.objects.has(node.object.name)
  ) {
    return key(node.property, node.computed)
  }
  return undefined
}

const output = (scope: Scope, body: Node): Node | undefined => {
  if (body.type !== "BlockStatement") {
    return body
  }
  for (const statement of body.body) {
    if (statement.type === "ReturnStatement") {
      return statement === body.body.at(-1)
        ? (statement.argument ?? undefined)
        : undefined
    }
    if (
      statement.type !== "VariableDeclaration" ||
      statement.kind !== "const"
    ) {
      return undefined
    }
    for (const { id, init } of statement.declarations) {
      if (init === null) {
        return undefined
      }
      if (id.type === "Identifier") {
        scope.locals.set(id.name, init)
      } else if (
        init.type !== "Identifier" ||
        !scope.objects.has(init.name) ||
        !bind(scope, id)
      ) {
        return undefined
      }
    }
  }
  return undefined
}

const classes = (node?: Node): ReadonlyArray<Node> => {
  if (node?.type === "JSXElement") {
    const attr = node.openingElement.attributes.findLast(
      (part) =>
        part.type === "JSXAttribute" &&
        part.name.type === "JSXIdentifier" &&
        (part.name.name === "className" || part.name.name === "class")
    )
    return attr?.type === "JSXAttribute" &&
      attr.value?.type === "JSXExpressionContainer"
      ? [attr.value.expression]
      : []
  }
  return builderClasses(node)
}

const methodClasses = (
  method: string | undefined,
  call: CallExpression
): ReadonlyArray<Node> => {
  const [first, second] = call.arguments
  if (method === "class" || method === "className") {
    return call.arguments
  }
  if (
    method === "attr" &&
    first?.type === "Literal" &&
    first.value === "class" &&
    second !== undefined
  ) {
    return [second]
  }
  if (method === "attrs" || method === "props") {
    const object = fields(first)
    const value = object?.get("class") ?? object?.get("className")
    return value === undefined ? [] : [value]
  }
  return []
}

const builderClasses = (node?: Node): ReadonlyArray<Node> => {
  const values: Array<Node> = []
  let call = node
  while (call?.type === "CallExpression") {
    const [first] = call.arguments
    if (first?.type === "Identifier" && first.name === "h") {
      return values
    }
    if (call.callee.type !== "MemberExpression") {
      return []
    }
    const { property, computed, object } = call.callee
    values.push(...methodClasses(key(property, computed), call))
    call = object
  }
  return call?.type === "MemberExpression" &&
    call.object.type === "Identifier" &&
    call.object.name === "h"
    ? values
    : []
}

const addChoices = (
  result: Map<string, ReadonlyArray<string>>,
  name: string,
  options: ReadonlyArray<string>
): void => {
  const previous = result.get(name)
  result.set(
    name,
    previous === undefined
      ? options
      : previous.filter((item) => options.includes(item))
  )
}

const connected = (
  scope: Scope,
  call: CallExpression,
  choices: Choices
): Choices => {
  const arg = resolve(scope.locals, call.arguments[0])
  if (arg?.type === "Identifier" && scope.objects.has(arg.name)) {
    return choices
  }
  const args = fields(arg)
  const result = new Map<string, ReadonlyArray<string>>()
  for (const [name, options] of choices) {
    const exposed = prop(scope, args?.get(name))
    if (exposed !== undefined) {
      addChoices(result, exposed, options)
    }
  }
  return result
}

const render = (
  scope: Scope,
  component: Node | undefined
): Node | undefined => {
  if (
    (component?.type !== "ArrowFunctionExpression" &&
      component?.type !== "FunctionDeclaration" &&
      component?.type !== "FunctionExpression") ||
    component.body === null
  ) {
    return undefined
  }
  const [first, second] = component.params
  const params =
    first?.type === "Identifier" && first.name === "h" ? second : first
  if (params === undefined || !bind(scope, params)) {
    return undefined
  }
  if (component.id !== null) {
    scope.locals.set(component.id.name, component)
  }
  for (const param of component.params) {
    if (param !== params) {
      if (param.type !== "Identifier") {
        return undefined
      }
      scope.locals.set(param.name, component)
    }
  }
  return resolve(scope.locals, output(scope, component.body))
}

/** Trace only class values on the returned element and only choices derived from public props. */
const discover = (component: Node | undefined, recipes: Recipes): Choices => {
  const scope: Scope = {
    locals: new Map(),
    props: new Map(),
    objects: new Set(),
  }
  const pending = [...classes(render(scope, component))]
  const seen = new Set<Node>()
  const result = new Map<string, ReadonlyArray<string>>()
  for (const input of pending) {
    const value = resolve(scope.locals, input)
    if (value?.type !== "CallExpression" || seen.has(value)) {
      continue
    }
    seen.add(value)
    const callee = resolve(scope.locals, value.callee)
    if (
      callee?.type !== "Identifier" ||
      scope.objects.has(callee.name) ||
      scope.props.has(callee.name)
    ) {
      continue
    }
    if (recipes.joins(callee.name)) {
      pending.push(...value.arguments)
      continue
    }
    const choices = recipes.choices(callee.name)
    if (choices !== undefined) {
      for (const [name, options] of connected(scope, value, choices)) {
        addChoices(result, name, options)
      }
    }
  }
  return result
}

const read = localModuleReader(({ path, result, exports }) => {
  const recipes = variantRecipes(result)
  return (name: string) => {
    const local = exports.get(name)
    if (local === undefined) {
      return undefined
    }
    const choices = discover(recipes.component(local), recipes)
    return { path, choices }
  }
})

export const variantGuidance = (
  context: Context,
  contract: ComponentContract
): string | undefined => {
  const explicit = contract.variants
  const inferred =
    explicit === undefined && contract.discoverVariants !== false
      ? read(context, contract.from)?.(contract.name)
      : undefined
  const choices = inferred?.choices ?? new Map(Object.entries(explicit ?? {}))
  const props = [...choices]
    .flatMap(([name, options]) =>
      name === "style" || CLASS_ATTRIBUTE.test(name) || options.length === 0
        ? []
        : [`\`${name}\` (${options.join(", ")})`]
    )
    .join(" or ")
  if (props.length === 0) {
    return undefined
  }
  const origin = inferred === undefined ? "" : ` from \`${inferred.path}\``
  return `Use ${props}${origin} instead.`
}
