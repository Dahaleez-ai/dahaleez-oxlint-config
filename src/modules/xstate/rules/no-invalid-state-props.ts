/** Adapted from https://github.com/rlaffers/eslint-plugin-xstate lib/rules/no-invalid-state-props.js @ 9988c15 (MIT); see THIRD_PARTY_NOTICES.md.
 * v6 key sets from types.v6.d.ts, choice states, `timeout`/`onTimeout`, and a closest-key suggestion. */
import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { propertyNamed, staticString } from "../../../lib/ast.ts"
import {
  codeList,
  didYouMean,
  ownProperties,
  propertyName,
} from "../internal/ast.ts"
import { machineVisitor, stateType } from "../internal/machine.ts"
import type { StateNode } from "../internal/machine.ts"
import {
  CHOICE_STATE_KEYS,
  MACHINE_KEYS,
  REMOVED_MACHINE_KEYS,
  REMOVED_STATE_KEYS,
  STATE_NODE_KEYS,
  STATE_TYPES,
} from "../internal/v6-api.ts"

const HISTORY_VALUES = new Set(["shallow", "deep"])
const NO_CHILDREN_TYPES = new Set(["atomic", "final", "history", "parallel"])

const validKeys = (
  type: string | undefined,
  isMachine: boolean
): ReadonlySet<string> => {
  if (type === "choice") {
    return CHOICE_STATE_KEYS
  }
  return isMachine ? MACHINE_KEYS : STATE_NODE_KEYS
}

export const noInvalidStateProps: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid keys and values that XState v6 does not accept on state nodes and the machine root.",
    },
    schema: [],
    messages: {
      unknownKey:
        "`{{key}}` is not a v6 {{where}} key{{suggestion}}. Valid keys: {{valid}}.",
      contextOnState:
        "`context` is only valid on the machine root: move it to the `createMachine` config, or narrow it for this state with `schemas: { context }` in `setup({ states })`.",
      choiceKey:
        "A choice state accepts only {{valid}}; `{{key}}` makes `createMachine` throw. Move it to a state that the `choice` function targets.",
      missingChoice:
        "A `type: 'choice'` state needs a `choice` function that returns `{ target }`, e.g. `choice: ({ context }) => context.ok ? { target: 'done' } : { target: 'retry' }`.",
      invalidType:
        "`type: '{{value}}'` is not a v6 state type. Use one of: {{valid}}.",
      historyOnly:
        "`{{key}}` is only valid on a `type: 'history'` state. Add `type: 'history'` or remove `{{key}}`.",
      invalidHistory:
        "`history: '{{value}}'` is invalid. Use `'shallow'`, `'deep'` or a boolean.",
      initialWithoutChildren:
        "`initial` only applies to a compound state with child `states`; remove it from this {{kind}} state.",
      timeoutWithoutOnTimeout:
        "`timeout` requires an `onTimeout` transition on the same state, e.g. `onTimeout: { target: 'timedOut' }`.",
    },
  },
  createOnce(context) {
    const checkKeys = (state: StateNode, type: string | undefined): void => {
      const isMachine = state.kind === "machine"
      const valid = validKeys(type, isMachine)
      for (const property of ownProperties(state.node)) {
        const key = propertyName(property)
        if (
          key === undefined ||
          REMOVED_STATE_KEYS.has(key) ||
          (isMachine && REMOVED_MACHINE_KEYS.has(key)) ||
          valid.has(key)
        ) {
          continue
        }
        if (
          type === "choice" &&
          (STATE_NODE_KEYS.has(key) || key === "context")
        ) {
          context.report({
            node: property,
            messageId: "choiceKey",
            data: { key, valid: codeList(CHOICE_STATE_KEYS) },
          })
        } else if (key === "context") {
          context.report({ node: property, messageId: "contextOnState" })
        } else {
          context.report({
            node: property.key,
            messageId: "unknownKey",
            data: {
              key,
              where: isMachine ? "machine config" : "state node",
              suggestion: didYouMean(key, valid),
              valid: codeList(valid),
            },
          })
        }
      }
    }

    const checkType = (
      node: StateNode["node"],
      type: string | undefined
    ): void => {
      const typeProperty = propertyNamed(node, "type")
      if (
        type !== undefined &&
        !STATE_TYPES.has(type) &&
        typeProperty !== undefined
      ) {
        context.report({
          node: typeProperty.value,
          messageId: "invalidType",
          data: { value: type, valid: codeList(STATE_TYPES) },
        })
      }
      if (type === "choice" && propertyNamed(node, "choice") === undefined) {
        context.report({ node, messageId: "missingChoice" })
      }
    }

    const checkHistory = (
      node: StateNode["node"],
      type: string | undefined
    ): void => {
      if (type !== "history" && type !== "choice") {
        for (const key of ["history", "target"]) {
          const property = propertyNamed(node, key)
          if (property !== undefined) {
            context.report({
              node: property,
              messageId: "historyOnly",
              data: { key },
            })
          }
        }
      }
      const history = propertyNamed(node, "history")
      const historyValue =
        history === undefined ? undefined : staticString(history.value)
      if (
        history !== undefined &&
        historyValue !== undefined &&
        !HISTORY_VALUES.has(historyValue)
      ) {
        context.report({
          node: history.value,
          messageId: "invalidHistory",
          data: { value: historyValue },
        })
      }
    }

    const checkInitial = (
      node: StateNode["node"],
      type: string | undefined
    ): void => {
      const initial = propertyNamed(node, "initial")
      if (
        initial !== undefined &&
        type !== "choice" &&
        ((type !== undefined && NO_CHILDREN_TYPES.has(type)) ||
          propertyNamed(node, "states") === undefined)
      ) {
        context.report({
          node: initial,
          messageId: "initialWithoutChildren",
          data: { kind: type ?? "atomic" },
        })
      }
    }

    const checkTimeout = (node: StateNode["node"]): void => {
      const timeout = propertyNamed(node, "timeout")
      if (
        timeout !== undefined &&
        propertyNamed(node, "onTimeout") === undefined
      ) {
        context.report({
          node: timeout,
          messageId: "timeoutWithoutOnTimeout",
        })
      }
    }

    return machineVisitor(context, {
      state(state) {
        const { node } = state
        const type = stateType(node)
        checkKeys(state, type)
        checkType(node, type)
        checkHistory(node, type)
        checkInitial(node, type)
        checkTimeout(node)
      },
    })
  },
})
