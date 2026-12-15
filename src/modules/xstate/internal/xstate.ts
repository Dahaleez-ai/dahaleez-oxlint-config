import type { Context, ESTree } from "@oxlint/plugins"

import { memberPropertyName } from "../../../lib/ast.ts"
import { importedMember } from "../../../lib/imports.ts"
import { constValue } from "./scope.ts"

const CORE = new Set(["xstate"])
const EFFECT = new Set(["@xstate/effect"])

export type FactoryKind = "machine" | "setup" | "stateConfig" | "invoke"

const FACTORIES: ReadonlyMap<string, FactoryKind> = new Map([
  ["createMachine", "machine"],
  ["setup", "setup"],
  ["createStateConfig", "stateConfig"],
  ["createInvoke", "invoke"],
])

interface Factory {
  readonly kind: FactoryKind
  readonly config: ESTree.ObjectExpression
}

/** Follow a setup builder through local aliases and extend(), without treating arbitrary factory results as builders. */
export const xstateCallee = (
  context: Context,
  callee: ESTree.Node,
  depth = 0
): string | undefined => {
  if (depth > 12) {
    return undefined
  }
  const value = constValue(context, callee)
  const core = importedMember(context, value, CORE)
  if (core !== undefined) {
    return core
  }
  if (importedMember(context, value, EFFECT) === "setupEffect") {
    return "setup"
  }
  if (value.type === "Identifier" && value !== callee) {
    return xstateCallee(context, value, depth + 1)
  }
  if (value.type !== "MemberExpression") {
    return undefined
  }
  const name = memberPropertyName(value)
  if (name === undefined || (name !== "extend" && !FACTORIES.has(name))) {
    return undefined
  }
  const builder = constValue(context, value.object)
  if (
    builder.type !== "CallExpression" ||
    xstateCallee(context, builder.callee, depth + 1) !== "setup"
  ) {
    return undefined
  }
  return name === "extend" ? "setup" : name
}

export const factoryOf = (
  context: Context,
  call: ESTree.CallExpression
): Factory | undefined => {
  const kind = FACTORIES.get(xstateCallee(context, call.callee) ?? "")
  if (kind === undefined) {
    return undefined
  }
  const argument =
    kind === "stateConfig" ? call.arguments.at(-1) : call.arguments[0]
  if (argument === undefined || argument.type === "SpreadElement") {
    return undefined
  }
  const config = constValue(context, argument)
  return config.type === "ObjectExpression" ? { kind, config } : undefined
}
