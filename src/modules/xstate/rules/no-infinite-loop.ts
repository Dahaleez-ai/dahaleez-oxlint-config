/** Adapted from https://github.com/rlaffers/eslint-plugin-xstate lib/rules/no-infinite-loop.js @ 9988c15 (MIT); see THIRD_PARTY_NOTICES.md.
 * rewritten for v6 `always` transitions, which are one object or one function instead of guarded arrays. */
import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import {
  propertyNamed,
  isFunctionNode,
  staticString,
} from "../../../lib/ast.ts"
import type { FunctionNode } from "../../../lib/ast.ts"
import { enqMethod, functionArgs } from "../internal/args.ts"
import { hasSpread, returnedValues } from "../internal/ast.ts"
import { machineVisitor, stateId } from "../internal/machine.ts"
import type { StateNode } from "../internal/machine.ts"
import { constValue } from "../internal/scope.ts"
import { reportCycles } from "../internal/siblings.ts"

const targetsItself = (
  result: ESTree.ObjectExpression,
  state: StateNode
): boolean => {
  const target = propertyNamed(result, "target")
  const value = target === undefined ? undefined : staticString(target.value)
  if (value === undefined) {
    return false
  }
  if (value.startsWith("#")) {
    return value.slice(1) === stateId(state)
  }
  return state.key !== undefined && value === state.key
}

/** An unconditional top-level `enq(...)` statement selects the transition even when the function returns nothing. */
const enqueuesUnconditionally = (
  context: Context,
  fn: FunctionNode
): boolean => {
  if (fn.body?.type !== "BlockStatement") {
    return false
  }
  const args = functionArgs(fn)
  for (const statement of fn.body.body) {
    if (
      statement.type === "ReturnStatement" ||
      statement.type === "IfStatement"
    ) {
      return false
    }
    if (
      statement.type === "ExpressionStatement" &&
      statement.expression.type === "CallExpression" &&
      enqMethod(context, statement.expression, args) !== undefined
    ) {
      return true
    }
  }
  return false
}

export const noInfiniteLoop: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Detect eventless self-loops and unconditional cycles between sibling states.",
    },
    schema: [],
    messages: {
      cycle:
        "This unconditional eventless cycle returns to '{{next}}'. Guard a transition or wait for an event so the machine can settle.",
      alwaysTaken:
        "This `always` transition is taken on every microstep and {{reason}}, so XState re-runs it until the actor fails with InfiniteTransitionError. Write it as a function that returns `undefined` (before calling `enq`) once its condition no longer holds, and target a different state.",
      unchangedBranch:
        "This `always` result {{reason}} and returns no `context` patch, so the condition that selected it still holds on the next microstep and it loops forever. Return `{ target: '<another state>' }`, or add a `context` patch that makes the condition false.",
    },
  },
  createOnce(context) {
    return machineVisitor(context, {
      state(state) {
        reportCycles(context, state)
      },
      transition({ kind, value, state }) {
        if (kind !== "always") {
          return
        }
        const to =
          value.type === "ObjectExpression"
            ? propertyNamed(value, "to")
            : undefined
        if (value.type === "ObjectExpression" && to === undefined) {
          if (hasSpread(value)) {
            return
          }
          const hasTarget = propertyNamed(value, "target") !== undefined
          if (!hasTarget || targetsItself(value, state)) {
            context.report({
              node: value,
              messageId: "alwaysTaken",
              data: {
                reason: hasTarget ? "targets its own state" : "has no target",
              },
            })
          }
          return
        }
        const fn = constValue(context, to?.value ?? value)
        if (!isFunctionNode(fn)) {
          return
        }
        checkFunction(context, fn, state)
      },
    })
  },
})

const checkFunction = (
  context: Context,
  fn: FunctionNode,
  state: StateNode
): void => {
  const results = returnedValues(fn)
  const enqueues = enqueuesUnconditionally(context, fn)
  const alwaysTaken =
    enqueues ||
    (results.length > 0 && results.every((result) => result !== undefined))
  const loops = results.flatMap((result) =>
    result?.type === "ObjectExpression" &&
    !hasSpread(result) &&
    propertyNamed(result, "reject") === undefined &&
    (propertyNamed(result, "target") === undefined ||
      targetsItself(result, state))
      ? [result]
      : []
  )
  const onlyLoops = alwaysTaken && loops.length === results.length
  for (const result of loops) {
    const reason =
      propertyNamed(result, "target") === undefined
        ? "has no target"
        : "targets its own state"
    if (onlyLoops) {
      context.report({
        node: result,
        messageId: "alwaysTaken",
        data: { reason },
      })
    } else if (propertyNamed(result, "context") === undefined) {
      context.report({
        node: result,
        messageId: "unchangedBranch",
        data: { reason },
      })
    }
  }
  if (enqueues && results.every((result) => result === undefined)) {
    context.report({
      node: fn,
      messageId: "alwaysTaken",
      data: { reason: "has no target" },
    })
  }
}
