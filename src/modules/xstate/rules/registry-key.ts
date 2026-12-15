/** Adapted from https://github.com/rlaffers/eslint-plugin-xstate lib/rules/system-id.js @ 9988c15 (MIT); see THIRD_PARTY_NOTICES.md.
 * v6 renamed `systemId` to `registryKey`; uniqueness is checked only between actors that can be alive together. */
import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import {
  propertyNamed,
  staticString,
  walk,
  unwrapExpression,
} from "../../../lib/ast.ts"
import { enqMethod, functionArgs } from "../internal/args.ts"
import { machineVisitor, stateType } from "../internal/machine.ts"
import type { StateNode } from "../internal/machine.ts"

interface Registration {
  readonly key: string
  readonly state: StateNode
}

const lineage = (state: StateNode): Array<StateNode> => {
  const chain: Array<StateNode> = []
  for (
    let current: StateNode | undefined = state;
    current !== undefined;
    current = current.parent
  ) {
    chain.unshift(current)
  }
  return chain
}

/** Two invoking states are active together when one contains the other or they sit in regions of a parallel state. */
const coActive = (left: StateNode, right: StateNode): boolean => {
  const leftChain = lineage(left)
  const rightChain = lineage(right)
  let shared = 0
  while (
    shared < leftChain.length &&
    shared < rightChain.length &&
    leftChain[shared]?.node === rightChain[shared]?.node
  ) {
    shared += 1
  }
  if (shared === 0) {
    return false
  }
  if (shared === leftChain.length || shared === rightChain.length) {
    return true
  }
  const ancestor = leftChain[shared - 1]
  return ancestor !== undefined && stateType(ancestor.node) === "parallel"
}

export const registryKey: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `registryKey` values to be non-empty strings, unique among invoked actors that can be registered at the same time.",
    },
    schema: [],
    messages: {
      invalidKey:
        "`registryKey` must be a non-empty string naming the actor in the system registry, e.g. `registryKey: 'notifications'`.",
      duplicateKey:
        "Registry key `{{key}}` is already used by an actor that can run at the same time; registering it twice errors the actor. Give each actor a distinct `registryKey`.",
    },
  },
  createOnce(context) {
    let registrations: Array<Registration> = []

    const validate = (property: ESTree.ObjectProperty): string | undefined => {
      const value = unwrapExpression(property.value)
      const key = staticString(value)
      if (
        (value.type === "Literal" && key === undefined) ||
        key?.trim() === ""
      ) {
        context.report({ node: property.value, messageId: "invalidKey" })
        return undefined
      }
      return key
    }

    const machines = machineVisitor(context, {
      invoke({ config, state }) {
        const property =
          config === undefined
            ? undefined
            : propertyNamed(config, "registryKey")
        const key = property === undefined ? undefined : validate(property)
        if (property === undefined || key === undefined) {
          return
        }
        if (
          registrations.some(
            (other) => other.key === key && coActive(other.state, state)
          )
        ) {
          context.report({
            node: property.value,
            messageId: "duplicateKey",
            data: { key },
          })
        }
        registrations.push({ key, state })
      },
      function({ fn }) {
        const args = functionArgs(fn)
        walk(fn, (node) => {
          if (
            node.type !== "CallExpression" ||
            enqMethod(context, node, args) !== "spawn"
          ) {
            return
          }
          const options =
            node.arguments[1] === undefined
              ? undefined
              : unwrapExpression(node.arguments[1])
          const property =
            options?.type === "ObjectExpression"
              ? propertyNamed(options, "registryKey")
              : undefined
          if (property !== undefined) {
            validate(property)
          }
        })
      },
    })

    return {
      before: machines.before,
      CallExpression(node) {
        registrations = []
        machines.CallExpression(node)
      },
    }
  },
})
