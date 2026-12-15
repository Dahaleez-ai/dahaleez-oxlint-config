import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import {
  propertyNamed,
  memberPropertyName,
  staticString,
  walk,
  unwrapExpression,
} from "../../../lib/ast.ts"
import { importedName, importOf } from "../../../lib/imports.ts"
import { enqMethod, functionArgs, argumentField } from "../internal/args.ts"
import { ownProperties, propertyName } from "../internal/ast.ts"
import { machineVisitor } from "../internal/machine.ts"
import type { Transition } from "../internal/machine.ts"
import {
  DEPRECATED_EXPORTS,
  LIFECYCLE_EVENTS,
  REMOVED_ACTOR_OPTIONS,
  REMOVED_EXPORTS,
  REMOVED_MACHINE_KEYS,
  REMOVED_MODULES,
  REMOVED_STATE_KEYS,
  REMOVED_TRANSITION_KEYS,
} from "../internal/v6-api.ts"
import { xstateCallee } from "../internal/xstate.ts"

const V5_LIFECYCLE_PREFIXES: ReadonlyMap<string, string> = new Map([
  ["xstate.done.actor.", "xstate.done.actor"],
  ["xstate.rejection.actor.", "xstate.rejection.actor"],
  ["xstate.error.actor.", "xstate.error.actor"],
  ["xstate.done.state.", "xstate.done.state"],
  ["xstate.after.", "xstate.after"],
  ["xstate.snapshot.", "xstate.snapshot.actor"],
])

const suffixedLifecycle = (
  event: string
): { category: string; suffix: string } | undefined => {
  if (LIFECYCLE_EVENTS.has(event)) {
    return undefined
  }
  for (const [prefix, category] of V5_LIFECYCLE_PREFIXES) {
    if (event.startsWith(prefix)) {
      return { category, suffix: event.slice(prefix.length) }
    }
  }
  return undefined
}

const reportRemovedKeys = (
  context: Context,
  object: ESTree.ObjectExpression,
  removed: ReadonlyMap<string, string>,
  messageId: "removedMachineKey" | "removedStateKey" | "removedTransitionKey"
): void => {
  for (const property of ownProperties(object)) {
    const key = propertyName(property)
    const replacement = key === undefined ? undefined : removed.get(key)
    if (key !== undefined && replacement !== undefined) {
      context.report({ node: property, messageId, data: { key, replacement } })
    }
  }
}

const reportRemovedOptions = (
  context: Context,
  options: ESTree.Node | undefined,
  where: string
): void => {
  const object = options === undefined ? undefined : unwrapExpression(options)
  if (object?.type !== "ObjectExpression") {
    return
  }
  for (const property of ownProperties(object)) {
    const key = propertyName(property)
    const replacement =
      key === undefined ? undefined : REMOVED_ACTOR_OPTIONS.get(key)
    if (key !== undefined && replacement !== undefined) {
      context.report({
        node: property,
        messageId: "removedOption",
        data: { key, where, replacement },
      })
    }
  }
}

const checkTransition = (context: Context, transition: Transition): void => {
  const { value, event, kind, property } = transition
  if (kind === "on" && event !== undefined) {
    const suffixed = suffixedLifecycle(event)
    if (suffixed !== undefined) {
      context.report({
        node: property.key,
        messageId: "suffixedLifecycleEvent",
        data: {
          event,
          category: suffixed.category,
          field: LIFECYCLE_EVENTS.get(suffixed.category) ?? "actorId",
          id: suffixed.suffix,
        },
      })
    }
  }
  const target = staticString(value)
  if (target !== undefined) {
    context.report({
      node: value,
      messageId: "stringTransition",
      data: { target },
    })
  } else if (value.type === "ArrayExpression") {
    context.report({ node: value, messageId: "transitionArray" })
  } else if (value.type === "ObjectExpression") {
    reportRemovedKeys(
      context,
      value,
      REMOVED_TRANSITION_KEYS,
      "removedTransitionKey"
    )
  }
}

export const noV5Api: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid XState v5 (and v6 alpha) APIs, config keys and syntax that xstate@6.0.0-beta.12 removed.",
    },
    schema: [],
    messages: {
      removedExport:
        "`{{name}}` is not exported by xstate v6: {{replacement}}. Remove `{{name}}` from the import.",
      deprecatedExport:
        "`{{name}}` from `{{module}}` is deprecated in v6: {{replacement}}.",
      removedModule:
        "`{{module}}` does not exist for XState v6: {{replacement}}. Remove this import.",
      implementationsArgument:
        "`createMachine` takes one argument in v6 and throws on a second: move these implementations into the config's `actions`/`guards`/`actors`/`delays` keys, `setup({ ... })`, or `machine.provide({ ... })`.",
      removedMachineKey:
        "`{{key}}` is a v5 machine key that v6 rejects or ignores: {{replacement}}.",
      removedStateKey:
        "`{{key}}` is a v5 state node key that v6 rejects: {{replacement}}.",
      removedTransitionKey:
        "`{{key}}` is a v5 transition key that v6 rejects: {{replacement}}.",
      removedOption: "`{{key}}` is not a v6 {{where}} option: {{replacement}}.",
      stringTransition:
        "Bare string transitions throw in v6: write `{ target: '{{target}}' }`.",
      transitionArray:
        "Transition arrays are not v6 authoring syntax: replace the array with one transition function that checks each condition in order and returns `{ target }` for the first that passes, or `undefined` when none does.",
      suffixedLifecycleEvent:
        "`{{event}}` never matches in v6: key the transition by `'{{category}}'` and select it with `matches: { {{field}}: '{{id}}' }`.",
    },
  },
  createOnce(context) {
    const machines = machineVisitor(context, {
      factory(kind, config, call) {
        if (kind === "machine" && call.arguments.length > 1) {
          const [, implementations] = call.arguments
          if (implementations !== undefined) {
            context.report({
              node: implementations,
              messageId: "implementationsArgument",
            })
          }
        }
        if (kind === "machine" || kind === "setup") {
          reportRemovedKeys(
            context,
            config,
            REMOVED_MACHINE_KEYS,
            "removedMachineKey"
          )
        }
      },
      state(state) {
        reportRemovedKeys(
          context,
          state.node,
          REMOVED_STATE_KEYS,
          "removedStateKey"
        )
      },
      transition(transition) {
        checkTransition(context, transition)
      },
      invoke({ config }) {
        const systemId =
          config === undefined ? undefined : propertyNamed(config, "systemId")
        if (systemId !== undefined) {
          context.report({
            node: systemId,
            messageId: "removedOption",
            data: {
              key: "systemId",
              where: "invoke",
              replacement: "rename it to `registryKey`",
            },
          })
        }
      },
      function({ fn, role }) {
        const args = functionArgs(fn)
        walk(fn, (node) => {
          if (
            node.type === "CallExpression" &&
            (role === "context"
              ? argumentField(context, node.callee, args) === "spawn"
              : enqMethod(context, node, args) === "spawn")
          ) {
            reportRemovedOptions(context, node.arguments[1], "spawn")
          }
        })
      },
    })

    return {
      before: machines.before,
      ImportDeclaration(node) {
        const module = node.source.value
        const moduleReplacement = REMOVED_MODULES.get(module)
        if (moduleReplacement !== undefined) {
          context.report({
            node,
            messageId: "removedModule",
            data: { module, replacement: moduleReplacement },
          })
          return
        }
        const deprecated = DEPRECATED_EXPORTS.get(module)
        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") {
            continue
          }
          const name = importedName(specifier.imported)
          const removed =
            module === "xstate" ? REMOVED_EXPORTS.get(name) : undefined
          if (removed !== undefined) {
            context.report({
              node: specifier,
              messageId: "removedExport",
              data: { name, replacement: removed },
            })
          }
          const replacement = deprecated?.get(name)
          if (replacement !== undefined) {
            context.report({
              node: specifier,
              messageId: "deprecatedExport",
              data: { name, module, replacement },
            })
          }
        }
      },
      MemberExpression(node) {
        const name = memberPropertyName(node)
        const object = unwrapExpression(node.object)
        const replacement =
          name === undefined ? undefined : REMOVED_EXPORTS.get(name)
        const namespace =
          object.type === "Identifier" ? importOf(context, object) : undefined
        if (
          name !== undefined &&
          replacement !== undefined &&
          namespace?.source === "xstate" &&
          namespace.imported === undefined
        ) {
          context.report({
            node,
            messageId: "removedExport",
            data: { name, replacement },
          })
        }
      },
      CallExpression(node) {
        machines.CallExpression(node)
        if (xstateCallee(context, node.callee) === "createActor") {
          reportRemovedOptions(context, node.arguments[1], "createActor")
        }
      },
    }
  },
})
