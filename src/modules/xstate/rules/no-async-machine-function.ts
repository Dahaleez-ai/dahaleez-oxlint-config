/** Adapted from https://github.com/rlaffers/eslint-plugin-xstate lib/rules/no-async-guard.js @ 9988c15 (MIT); see THIRD_PARTY_NOTICES.md.
 * v6 guards live inside transition functions, so every synchronous machine function is checked. */
import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { propertyNamed } from "../../../lib/ast.ts"
import { functionOf } from "../../../lib/scope.ts"
import { ownProperties, propertyName, returnedValues } from "../internal/ast.ts"
import { machineVisitor } from "../internal/machine.ts"
import { constValue } from "../internal/scope.ts"

export const noAsyncMachineFunction: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid async or generator transition, entry, exit, choice, guard, mapper and contract functions.",
    },
    schema: [],
    messages: {
      asyncFunction:
        "`{{name}}` must be synchronous: XState never awaits machine functions, and a transition that returns a Promise throws an execution error. Move the awaited work into `createAsyncLogic({ run })`, invoke it from the state, and handle its result in `onDone`/`onError`; for fire-and-forget work use `enq(async () => { … })`.",
    },
  },
  createOnce(context) {
    return machineVisitor(context, {
      function({ fn, role, name }) {
        if (role !== "src" && (fn.async || fn.generator)) {
          context.report({
            node: fn,
            messageId: "asyncFunction",
            data: { name },
          })
        }
        if (role !== "transition") {
          return
        }
        for (const result of returnedValues(fn)) {
          const ensures = propertyNamed(
            result === undefined ? undefined : constValue(context, result),
            "ensures"
          )
          const predicates =
            ensures === undefined
              ? undefined
              : constValue(context, ensures.value)
          if (predicates?.type !== "ObjectExpression") {
            continue
          }
          for (const property of ownProperties(predicates)) {
            const predicate = functionOf(context, property.value)
            if (
              predicate !== undefined &&
              (predicate.async || predicate.generator)
            ) {
              context.report({
                node: predicate,
                messageId: "asyncFunction",
                data: { name: propertyName(property) ?? "ensures" },
              })
            }
          }
        }
      },
    })
  },
})
