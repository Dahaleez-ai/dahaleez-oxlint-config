/** Adapted from https://github.com/rlaffers/eslint-plugin-xstate lib/rules/no-invalid-transition-props.js @ 9988c15 (MIT); see THIRD_PARTY_NOTICES.md.
 * v6 transition object keys (`matches`, `to`, `context`, `input`), `invoke` misplaced on a transition, and a closest-key suggestion. */
import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import {
  codeList,
  hasSpread,
  didYouMean,
  ownProperties,
  propertyName,
} from "../internal/ast.ts"
import { machineVisitor } from "../internal/machine.ts"
import { childrenOf, siblingTarget } from "../internal/siblings.ts"
import { REMOVED_TRANSITION_KEYS, TRANSITION_KEYS } from "../internal/v6-api.ts"

export const noInvalidTransitionProps: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Check XState v6 transition keys and literal targets in complete sibling maps.",
    },
    schema: [],
    messages: {
      missing:
        "No sibling state named '{{target}}' exists. Use a declared sibling, a descendant path or a state id.",
      unknownKey:
        "`{{key}}` is not a v6 transition key{{suggestion}}. Valid keys: {{valid}}. For conditions or effects, write the transition as a function `(args, enq) => ({ target, context })`.",
      invokeInTransition:
        "`invoke` is not a transition property: move `invoke` to the target state so the actor starts when that state is entered and stops when it is left.",
      toWithTarget:
        "A transition with a `to` function chooses its target inside `to`; remove `target` and return `{ target }` from `to`.",
    },
  },
  createOnce(context) {
    return machineVisitor(context, {
      transition({ value, state }) {
        if (value.type !== "ObjectExpression") {
          return
        }
        const keys = ownProperties(value).map((property) => ({
          property,
          key: propertyName(property),
        }))
        for (const { property, key } of keys) {
          if (
            key === undefined ||
            TRANSITION_KEYS.has(key) ||
            REMOVED_TRANSITION_KEYS.has(key)
          ) {
            continue
          }
          if (key === "invoke") {
            context.report({ node: property, messageId: "invokeInTransition" })
            continue
          }
          context.report({
            node: property.key,
            messageId: "unknownKey",
            data: {
              key,
              suggestion: didYouMean(key, TRANSITION_KEYS),
              valid: codeList(TRANSITION_KEYS),
            },
          })
        }
        const target = keys.find(({ key }) => key === "target")
        if (target !== undefined && keys.some(({ key }) => key === "to")) {
          context.report({ node: target.property, messageId: "toWithTarget" })
          return
        }
        if (target && state.parent && !hasSpread(value)) {
          const name = siblingTarget(target.property.value)
          if (
            name !== undefined &&
            childrenOf(context, state.parent)?.has(name) === false
          ) {
            context.report({
              node: target.property.value,
              messageId: "missing",
              data: { target: name },
            })
          }
        }
      },
    })
  },
})
