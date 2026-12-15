import type { Context, ESTree, VisitorWithHooks } from "@oxlint/plugins"

import {
  propertyNamed,
  isFunctionNode,
  staticString,
  unwrapExpression,
} from "../../../lib/ast.ts"
import type { FunctionNode } from "../../../lib/ast.ts"
import { importsFrom } from "../../../lib/imports.ts"
import { ownProperties, propertyName } from "./ast.ts"
import { constValue } from "./scope.ts"
import type { TRANSITION_PROPERTIES } from "./v6-api.ts"
import { INVOKE_TRANSITION_PROPERTIES } from "./v6-api.ts"
import { factoryOf } from "./xstate.ts"
import type { FactoryKind } from "./xstate.ts"

export interface StateNode {
  readonly node: ESTree.ObjectExpression
  readonly key: string | undefined
  readonly parent: StateNode | undefined
  readonly kind: "machine" | "stateConfig" | "state"
  readonly path: ReadonlyArray<string>
  readonly machineId: string | undefined
}

type TransitionKind =
  | "on"
  | "after"
  | (typeof TRANSITION_PROPERTIES)[number]
  | (typeof INVOKE_TRANSITION_PROPERTIES)[number]

const isInvokeTransition = (
  name: string
): name is (typeof INVOKE_TRANSITION_PROPERTIES)[number] =>
  INVOKE_TRANSITION_PROPERTIES.some((property) => property === name)

export interface Transition {
  readonly value: ESTree.Node
  readonly property: ESTree.ObjectProperty
  readonly kind: TransitionKind
  readonly event: string | undefined
  readonly state: StateNode
}

interface Invoke {
  readonly node: ESTree.Node
  readonly config: ESTree.ObjectExpression | undefined
  readonly state: StateNode
  readonly created: boolean
}

export type FunctionRole =
  | "transition"
  | "entry"
  | "exit"
  | "choice"
  | "mapper"
  | "guard"
  | "invariant"
  | "context"
  | "src"

export interface MachineFunction {
  readonly fn: FunctionNode
  readonly role: FunctionRole
  readonly name: string
}

interface MachineVisitor {
  readonly factory?: (
    kind: FactoryKind,
    config: ESTree.ObjectExpression,
    call: ESTree.CallExpression
  ) => void
  readonly state?: (state: StateNode) => void
  readonly transition?: (transition: Transition) => void
  readonly invoke?: (invoke: Invoke) => void
  readonly function?: (fn: MachineFunction) => void
}

export const ENQ_ROLES: ReadonlySet<FunctionRole> = new Set([
  "transition",
  "entry",
  "exit",
])

const MAPPER_KEYS = new Set(["output", "timeout"])

export const stateType = (
  node: ESTree.ObjectExpression
): string | undefined => {
  const type = propertyNamed(node, "type")
  return type === undefined ? undefined : staticString(type.value)
}

export const isCompound = (node: ESTree.ObjectExpression): boolean => {
  const type = stateType(node)
  return (
    type === "compound" ||
    type === "parallel" ||
    (type === undefined && propertyNamed(node, "states") !== undefined)
  )
}

const machineParts = (
  context: Context,
  visitor: MachineVisitor,
  once: (node: ESTree.Node) => boolean
) => {
  const visitFunction = (
    value: ESTree.Node,
    role: FunctionRole,
    name: string
  ): void => {
    if (visitor.function === undefined) {
      return
    }
    const fn = constValue(context, value)
    if (isFunctionNode(fn) && once(fn)) {
      visitor.function({ fn, role, name })
    }
  }

  const visitTransition = (
    property: ESTree.ObjectProperty,
    kind: TransitionKind,
    event: string | undefined,
    state: StateNode
  ): void => {
    const value = constValue(context, property.value)
    visitor.transition?.({ value, property, kind, event, state })
    if (visitor.function === undefined) {
      return
    }
    if (value.type !== "ObjectExpression") {
      visitFunction(value, "transition", event ?? kind)
      return
    }
    for (const member of ownProperties(value)) {
      const name = propertyName(member)
      if (name === "to") {
        visitFunction(member.value, "transition", event ?? kind)
      } else if (name === "context" || name === "input") {
        visitFunction(member.value, "mapper", name)
      }
    }
  }

  const visitInvoke = (element: ESTree.Node, state: StateNode): void => {
    const value = constValue(context, element)
    const factory =
      value.type === "CallExpression" ? factoryOf(context, value) : undefined
    const created = factory?.kind === "invoke"
    const inline = value.type === "ObjectExpression" ? value : undefined
    const config = created ? factory.config : inline
    visitor.invoke?.({ node: value, config, state, created })
    if (config === undefined) {
      return
    }
    for (const property of ownProperties(config)) {
      const name = propertyName(property) ?? ""
      if (isInvokeTransition(name)) {
        visitTransition(property, name, undefined, state)
      } else if (name === "input" || name === "timeout") {
        visitFunction(property.value, "mapper", name)
      } else if (name === "src") {
        visitFunction(property.value, "src", name)
      }
    }
  }

  const visitSources = (config: ESTree.ObjectExpression): void => {
    if (visitor.function === undefined) {
      return
    }
    for (const [name, role] of [
      ["guards", "guard"],
      ["delays", "mapper"],
      ["invariants", "invariant"],
    ] as const) {
      const map = propertyNamed(config, name)?.value
      const object = map === undefined ? undefined : constValue(context, map)
      if (object?.type !== "ObjectExpression") {
        continue
      }
      for (const property of ownProperties(object)) {
        visitFunction(property.value, role, propertyName(property) ?? name)
      }
    }
  }

  const visitEventMap = (
    kind: "on" | "after",
    value: ESTree.Node,
    state: StateNode
  ): void => {
    const map = constValue(context, value)
    if (map.type !== "ObjectExpression") {
      return
    }
    for (const transition of ownProperties(map)) {
      visitTransition(transition, kind, propertyName(transition), state)
    }
  }

  const visitInvokes = (input: ESTree.Node, state: StateNode): void => {
    const value = constValue(context, input)
    for (const element of value.type === "ArrayExpression"
      ? value.elements
      : [value]) {
      if (element !== null && element.type !== "SpreadElement") {
        visitInvoke(element, state)
      }
    }
  }

  return {
    visitFunction,
    visitTransition,
    visitSources,
    visitEventMap,
    visitInvokes,
  }
}

type MachineListeners = {
  [Name in "before" | "CallExpression"]: NonNullable<VisitorWithHooks[Name]>
}

/** Walks every xstate machine, setup, state config and inline invoke config in the file, calling `visitor` for
 * each part. Nodes reached twice, through shared consts, are visited once. */
export const machineVisitor = (
  context: Context,
  visitor: MachineVisitor
): MachineListeners => {
  let seen = new WeakSet<ESTree.Node>()

  const once = (node: ESTree.Node): boolean => {
    if (seen.has(node)) {
      return false
    }
    seen.add(node)
    return true
  }

  const {
    visitFunction,
    visitTransition,
    visitSources,
    visitEventMap,
    visitInvokes,
  } = machineParts(context, visitor, once)

  const visitChildStates = (value: ESTree.Node, state: StateNode): void => {
    const states = constValue(context, value)
    if (states.type !== "ObjectExpression") {
      return
    }
    for (const child of ownProperties(states)) {
      const childNode = constValue(context, child.value)
      const key = propertyName(child)
      if (childNode.type === "ObjectExpression") {
        visitState({
          node: childNode,
          key,
          parent: state,
          kind: "state",
          path: [...state.path, key ?? ""],
          machineId: state.machineId,
        })
      }
    }
  }

  const visitState = (state: StateNode): void => {
    if (!once(state.node)) {
      return
    }
    visitor.state?.(state)
    for (const property of ownProperties(state.node)) {
      const name = propertyName(property)
      const value = unwrapExpression(property.value)
      switch (name) {
        case "states": {
          visitChildStates(value, state)
          break
        }
        case "on":
        case "after": {
          visitEventMap(name, value, state)
          break
        }
        case "always":
        case "onDone":
        case "onError":
        case "onTimeout": {
          visitTransition(property, name, undefined, state)
          break
        }
        case "invoke": {
          visitInvokes(value, state)
          break
        }
        case "entry":
        case "exit":
        case "choice": {
          visitFunction(value, name, name)
          break
        }
        case "context": {
          if (state.kind === "machine") {
            visitFunction(value, "context", name)
          }
          break
        }
        default: {
          if (name !== undefined && MAPPER_KEYS.has(name)) {
            visitFunction(value, "mapper", name)
          }
        }
      }
    }
    if (state.kind === "machine") {
      visitSources(state.node)
    }
  }

  return {
    before() {
      seen = new WeakSet()
      return importsFrom(
        context.sourceCode.ast,
        (source) =>
          source === "xstate" ||
          source.startsWith("xstate/") ||
          source.startsWith("@xstate/")
      )
    },
    CallExpression(node) {
      const factory = factoryOf(context, node)
      if (factory === undefined || factory.kind === "invoke") {
        return
      }
      visitor.factory?.(factory.kind, factory.config, node)
      if (factory.kind === "setup") {
        if (once(factory.config)) {
          visitSources(factory.config)
        }
        return
      }
      const id = propertyNamed(factory.config, "id")
      visitState({
        node: factory.config,
        key: undefined,
        parent: undefined,
        kind: factory.kind,
        path: [],
        machineId:
          factory.kind === "machine" && id !== undefined
            ? staticString(id.value)
            : undefined,
      })
    },
  }
}

/** The id XState gives a state: its explicit `id`, or its key path joined by `.` and prefixed by the machine id. */
export const stateId = (state: StateNode): string | undefined => {
  const explicit = propertyNamed(state.node, "id")
  if (explicit !== undefined) {
    return staticString(explicit.value)
  }
  if (state.kind === "stateConfig") {
    return undefined
  }
  return [state.machineId, ...state.path]
    .filter((part) => part !== undefined && part !== "")
    .join(".")
}
