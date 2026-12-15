import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import {
  contains,
  isFunctionNode,
  memberPropertyName,
  walk,
  unwrapExpression,
} from "../../../lib/ast.ts"
import type { FunctionNode } from "../../../lib/ast.ts"
import { effectRef } from "../../../lib/effect-imports.ts"
import { isUnshadowedGlobal, variableOf } from "../../../lib/scope.ts"
import { argumentField, enqMethod, functionArgs } from "../internal/args.ts"
import type { FunctionArgs } from "../internal/args.ts"
import { ENQ_ROLES, machineVisitor } from "../internal/machine.ts"
import type { MachineFunction } from "../internal/machine.ts"
import {
  NONDETERMINISTIC_MEMBERS,
  wrappedSource,
} from "../internal/nondeterminism.ts"
import type { NamedNode } from "../internal/scope.ts"

const EFFECT_FUNCTIONS = new Set([
  "alert",
  "cancelAnimationFrame",
  "clearInterval",
  "clearTimeout",
  "confirm",
  "fetch",
  "prompt",
  "queueMicrotask",
  "requestAnimationFrame",
  "requestIdleCallback",
  "setInterval",
  "setTimeout",
])

const EFFECT_RUNNERS = new Set([
  "runCallback",
  "runFork",
  "runPromise",
  "runPromiseExit",
  "runSync",
  "runSyncExit",
])

const EFFECT_OBJECTS = new Set(["console"])

const IO_GLOBALS = new Set([
  "document",
  "history",
  "indexedDB",
  "localStorage",
  "location",
  "navigator",
  "sessionStorage",
  "window",
])

const IO_CONSTRUCTORS = new Set([
  "BroadcastChannel",
  "EventSource",
  "WebSocket",
  "Worker",
  "XMLHttpRequest",
])

const MUTATING_METHODS = new Set([
  "add",
  "clear",
  "copyWithin",
  "delete",
  "fill",
  "pop",
  "push",
  "reverse",
  "set",
  "shift",
  "sort",
  "splice",
  "unshift",
])

const PURE_ROLES = new Set([
  "transition",
  "entry",
  "exit",
  "choice",
  "mapper",
  "guard",
  "invariant",
  "context",
])

const describe = ({ role, name }: MachineFunction): string => {
  switch (role) {
    case "transition": {
      return `the \`${name}\` transition`
    }
    case "entry":
    case "exit": {
      return `\`${role}\``
    }
    case "choice": {
      return "the `choice` function"
    }
    case "invariant": {
      return `invariant \`${name}\``
    }
    case "guard": {
      return `guard \`${name}\``
    }
    case "context": {
      return "the initial `context` factory"
    }
    default: {
      return `the \`${name}\` mapper`
    }
  }
}

const baseIdentifier = (node: ESTree.Node): NamedNode | undefined => {
  let current = unwrapExpression(node)
  while (current.type === "MemberExpression") {
    current = unwrapExpression(current.object)
  }
  return current.type === "Identifier" ? current : undefined
}

const isReference = (node: ESTree.Node): boolean => {
  const { parent } = node
  if (parent === null) {
    return false
  }
  if (parent.type === "MemberExpression") {
    return parent.object === node || parent.computed
  }
  if (parent.type === "Property") {
    return parent.value === node
  }
  return !parent.type.startsWith("TS")
}

export const noImpureTransition: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep transition, entry, exit, choice, guard and mapper functions pure: no mutation of context, event or outer state, and no I/O, timers, clock or randomness outside `enq`.",
    },
    schema: [],
    messages: {
      nondeterministic:
        "`{{what}}` in {{where}} makes the machine nondeterministic: XState may evaluate machine functions more than once (`snapshot.can`, replay). Read the value where the event is sent and pass it in the event or input, e.g. `actor.send({ type: 'submit', at: Date.now() })`.",
      sideEffect:
        "`{{what}}` in {{where}} is a side effect; machine functions must be pure because XState may evaluate them more than once. {{fix}}",
      mutatesContext:
        "Do not mutate `context` in {{where}}: development builds freeze context and the write throws. Return a new value instead, e.g. `return { context: { items: [...context.items, item] } }`.",
      mutatesEvent:
        "Do not mutate `event` in {{where}}: events are shared with other transitions and listeners. Copy the value into a local variable or a `context` patch instead.",
      mutatesOuter:
        "{{where}} writes `{{name}}`, which lives outside the machine; machine functions must be pure. Keep the value in context and return `{ context: { … } }`, or move the write into `enq(() => { … })`.",
    },
  },
  createOnce(context) {
    return machineVisitor(context, {
      function(machineFunction) {
        if (PURE_ROLES.has(machineFunction.role)) {
          check(context, machineFunction)
        }
      },
    })
  },
})

/** A function handed to `enq(fn)` is the effect itself and runs after the transition, so it may be impure. */
const isEnqueued = (
  context: Context,
  fn: FunctionNode,
  args: FunctionArgs
): boolean => {
  const { parent } = fn
  return (
    parent.type === "CallExpression" &&
    parent.arguments.some((argument) => argument === fn) &&
    enqMethod(context, parent, args) === ""
  )
}

const isOuter = (
  context: Context,
  identifier: NamedNode,
  fn: FunctionNode
): boolean => {
  const [definition] = variableOf(context, identifier)?.defs ?? []
  return definition === undefined || !contains(fn, definition.node)
}

const checkDirectCall = (
  context: Context,
  call: ESTree.CallExpression,
  callee: ESTree.Node,
  {
    fn,
    where,
    fix,
  }: { readonly fn: FunctionNode; readonly where: string; readonly fix: string }
): boolean => {
  const ref = effectRef(context, callee)
  if (ref?.module === "Effect" && EFFECT_RUNNERS.has(ref.member)) {
    context.report({
      node: call,
      messageId: "sideEffect",
      data: { what: `Effect.${ref.member}`, where, fix },
    })
    return true
  }
  if (callee.type === "Identifier") {
    const source = wrappedSource(context, callee, fn)
    if (source !== undefined) {
      context.report({
        node: call,
        messageId: "nondeterministic",
        data: { what: source, where },
      })
      return true
    }
    if (
      EFFECT_FUNCTIONS.has(callee.name) &&
      isUnshadowedGlobal(context, callee)
    ) {
      context.report({
        node: call,
        messageId: "sideEffect",
        data: { what: callee.name, where, fix },
      })
    }
    return true
  }
  return false
}

const check = (context: Context, machineFunction: MachineFunction): void => {
  const { fn, role } = machineFunction
  const args = functionArgs(fn)
  const where = describe(machineFunction)
  const fix = ENQ_ROLES.has(role)
    ? "Queue it as an effect with `enq(() => { … })`, or move async work into `createAsyncLogic` invoked from the state."
    : "Move it into an effect the transition queues with `enq(() => { … })`, or into an invoked actor."

  const reportArgumentMutation = (
    target: ESTree.Node,
    node: ESTree.Node
  ): boolean => {
    const field = argumentField(context, target, args)
    if (field !== "context" && field !== "event") {
      return false
    }
    context.report({
      node,
      messageId: field === "context" ? "mutatesContext" : "mutatesEvent",
      data: { where },
    })
    return true
  }

  const checkCall = (call: ESTree.CallExpression): void => {
    const callee = unwrapExpression(call.callee)
    if (checkDirectCall(context, call, callee, { fn, where, fix })) {
      return
    }
    const method = memberPropertyName(callee)
    if (callee.type !== "MemberExpression" || method === undefined) {
      return
    }
    if (MUTATING_METHODS.has(method)) {
      reportArgumentMutation(callee.object, call)
    }
    const object = unwrapExpression(callee.object)
    if (object.type !== "Identifier" || !isUnshadowedGlobal(context, object)) {
      return
    }
    const [assigned] = call.arguments
    if (
      object.name === "Object" &&
      method === "assign" &&
      assigned !== undefined
    ) {
      reportArgumentMutation(assigned, call)
    }
    const what = `${object.name}.${method}`
    if (NONDETERMINISTIC_MEMBERS.get(object.name)?.has(method) === true) {
      context.report({
        node: call,
        messageId: "nondeterministic",
        data: { what, where },
      })
    } else if (EFFECT_OBJECTS.has(object.name)) {
      context.report({
        node: call,
        messageId: "sideEffect",
        data: { what, where, fix },
      })
    }
  }

  const reportMutation = (target: ESTree.Node, node: ESTree.Node): void => {
    if (reportArgumentMutation(target, node)) {
      return
    }
    const base = baseIdentifier(target)
    if (
      base !== undefined &&
      !IO_GLOBALS.has(base.name) &&
      isOuter(context, base, fn)
    ) {
      context.report({
        node,
        messageId: "mutatesOuter",
        data: {
          where: where[0]?.toUpperCase() + where.slice(1),
          name: base.name,
        },
      })
    }
  }

  walk(fn.body ?? fn, (node) => {
    if (isFunctionNode(node) && isEnqueued(context, node, args)) {
      return false
    }
    switch (node.type) {
      case "AssignmentExpression": {
        reportMutation(node.left, node)
        break
      }
      case "UpdateExpression": {
        reportMutation(node.argument, node)
        break
      }
      case "UnaryExpression": {
        if (node.operator === "delete") {
          reportMutation(node.argument, node)
        }
        break
      }
      case "CallExpression": {
        checkCall(node)
        break
      }
      case "NewExpression": {
        checkConstructor(context, node, where, fix)
        break
      }
      case "Identifier": {
        if (
          IO_GLOBALS.has(node.name) &&
          isReference(node) &&
          isUnshadowedGlobal(context, node)
        ) {
          context.report({
            node,
            messageId: "sideEffect",
            data: { what: node.name, where, fix },
          })
        }
        break
      }
      default:
    }
    return undefined
  })
}

const checkConstructor = (
  context: Context,
  node: ESTree.NewExpression,
  where: string,
  fix: string
): void => {
  const callee = unwrapExpression(node.callee)
  if (callee.type !== "Identifier" || !isUnshadowedGlobal(context, callee)) {
    return
  }
  if (callee.name === "Date" && node.arguments.length === 0) {
    context.report({
      node,
      messageId: "nondeterministic",
      data: { what: "new Date()", where },
    })
  } else if (IO_CONSTRUCTORS.has(callee.name)) {
    context.report({
      node,
      messageId: "sideEffect",
      data: { what: `new ${callee.name}()`, where, fix },
    })
  }
}
