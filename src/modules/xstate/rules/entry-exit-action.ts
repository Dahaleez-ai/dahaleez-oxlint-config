/** Adapted from https://github.com/rlaffers/eslint-plugin-xstate lib/rules/entry-exit-action.js @ 9988c15 (MIT); see THIRD_PARTY_NOTICES.md.
 * v6 accepts exactly one function, so strings, arrays and action objects are rejected. */
import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { propertyNamed, staticString } from "../../../lib/ast.ts"
import { machineVisitor } from "../internal/machine.ts"
import { constValue } from "../internal/scope.ts"

export const entryExitAction: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require `entry` and `exit` to be a single function, as XState v6 does.",
    },
    schema: [],
    messages: {
      namedAction:
        "`{{key}}: '{{name}}'` throws in v6: write `{{key}}: ({ actions }, enq) => { enq(actions.{{name}}) }`, passing any params as the second `enq` argument.",
      arrayAction:
        "`{{key}}` takes one function in v6 and an array throws: merge these actions into one `({ context, actions }, enq) => { … }` that calls `enq(...)` once per effect and returns a single `{ context }` patch.",
      objectAction:
        "`{{key}}` takes one function in v6; `{ type, params }` action objects belong to JSON configs. Write `{{key}}: ({ actions }, enq) => { enq(actions.name, params) }`.",
    },
  },
  createOnce(context) {
    return machineVisitor(context, {
      state({ node }) {
        for (const key of ["entry", "exit"]) {
          const property = propertyNamed(node, key)
          if (property === undefined) {
            continue
          }
          const value = constValue(context, property.value)
          const name = staticString(value)
          if (name !== undefined) {
            context.report({
              node: value,
              messageId: "namedAction",
              data: { key, name },
            })
          } else if (value.type === "ArrayExpression") {
            context.report({
              node: value,
              messageId: "arrayAction",
              data: { key },
            })
          } else if (value.type === "ObjectExpression") {
            context.report({
              node: value,
              messageId: "objectAction",
              data: { key },
            })
          }
        }
      },
    })
  },
})
