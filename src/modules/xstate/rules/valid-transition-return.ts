import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import {
  propertyNamed,
  isFunctionNode,
  staticString,
  unwrapExpression,
} from "../../../lib/ast.ts"
import { functionArgs } from "../internal/args.ts"
import {
  closest,
  codeList,
  hasSpread,
  ownProperties,
  propertyName,
  returnedValues,
} from "../internal/ast.ts"
import { machineVisitor } from "../internal/machine.ts"
import type { FunctionRole } from "../internal/machine.ts"
import type { Rejection } from "../internal/rejection.ts"
import { invalidReasons, rejectionOf } from "../internal/rejection.ts"
import { constValue } from "../internal/scope.ts"
import {
  ACTION_RESULT_KEYS,
  CHOICE_RESULT_KEYS,
  REJECTION_RESULT_KEYS,
  TRANSITION_RESULT_KEYS,
} from "../internal/v6-api.ts"

const RESULT_KEYS: ReadonlyMap<FunctionRole, ReadonlySet<string>> = new Map([
  ["transition", TRANSITION_RESULT_KEYS],
  ["entry", ACTION_RESULT_KEYS],
  ["exit", ACTION_RESULT_KEYS],
  ["choice", CHOICE_RESULT_KEYS],
])

const TRANSITIONING_KEYS = new Set(["target", "reenter"])

export const validTransitionReturn: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require transition, entry, exit and choice functions to return the result shape XState v6 reads.",
    },
    schema: [],
    messages: {
      invalidReasons:
        "A rejection needs a nonempty array of reasons, each with a string `type`. Return `reject([{ type: 'invalid' }])`.",
      mixedRejection:
        "A rejection consumes the event without taking a transition. Return `{ reject: reasons }` separately from the transition result.",
      unknownKey:
        "A {{role}} function may return only {{valid}}; XState ignores `{{key}}`. {{hint}}",
      actionTarget:
        "`{{role}}` functions cannot transition, so `{{key}}` is ignored. Move the transition to an `on`, `always` or `onDone` transition of this state.",
      contextMapper:
        "A returned `context` must be a patch object, not a function: compute it from the `context` argument and return `{ context: { field: value } }`.",
      stringResult:
        "Return `{ target: '{{target}}' }` instead of the bare string `'{{target}}'`.",
      arrayResult:
        "A {{role}} function returns one result object, not an array: return the single `{ target, context }` for the branch that applies.",
      invalidResult:
        "A {{role}} function must return a result object or nothing; `{{text}}` is not a valid result.",
      choiceWithoutTarget:
        "A `choice` function must resolve every branch to a target: add `target` to this result.",
      choiceUndefined:
        "A `choice` function must return `{ target }` on every path; returning nothing throws \"must resolve to a target\". End it with a fallback `return { target: '…' }`.",
    },
  },
  createOnce(context) {
    const checkRejection = (rejection: Rejection): void => {
      const { node, reasons } = rejection
      if (invalidReasons(context, reasons)) {
        context.report({
          node: reasons ?? node,
          messageId: "invalidReasons",
        })
      }
      if (
        node.type === "ObjectExpression" &&
        ownProperties(node).some((property) => {
          const key = propertyName(property)
          return key !== undefined && !REJECTION_RESULT_KEYS.has(key)
        })
      ) {
        context.report({ node, messageId: "mixedRejection" })
      }
    }

    const checkObject = (
      result: ESTree.ObjectExpression,
      role: FunctionRole,
      valid: ReadonlySet<string>
    ): void => {
      for (const property of ownProperties(result)) {
        const key = propertyName(property)
        if (key === undefined) {
          continue
        }
        if (
          key === "context" &&
          isFunctionNode(unwrapExpression(property.value))
        ) {
          context.report({ node: property.value, messageId: "contextMapper" })
          continue
        }
        if (valid.has(key)) {
          continue
        }
        if (
          (role === "entry" || role === "exit") &&
          TRANSITIONING_KEYS.has(key)
        ) {
          context.report({
            node: property,
            messageId: "actionTarget",
            data: { role, key },
          })
          continue
        }
        const suggestion = closest(key, valid)
        context.report({
          node: property.key,
          messageId: "unknownKey",
          data: {
            role,
            key,
            valid: codeList(valid),
            hint:
              suggestion === undefined
                ? `If \`${key}\` is a context field, nest it: \`{ context: { ${key}: … } }\`.`
                : `Did you mean \`${suggestion}\`?`,
          },
        })
      }
      if (
        role === "choice" &&
        !hasSpread(result) &&
        propertyNamed(result, "target") === undefined
      ) {
        context.report({ node: result, messageId: "choiceWithoutTarget" })
      }
    }

    return machineVisitor(context, {
      function({ fn, role }) {
        const valid = RESULT_KEYS.get(role)
        if (valid === undefined) {
          return
        }
        const args = functionArgs(fn)
        const results = returnedValues(fn)
        if (role === "choice" && results.includes(undefined)) {
          context.report({ node: fn, messageId: "choiceUndefined" })
        }
        const transitions = role === "transition" || role === "choice"
        for (const expression of results) {
          if (expression === undefined) {
            continue
          }
          const result = constValue(context, expression)
          const rejection =
            role === "transition"
              ? rejectionOf(context, result, args)
              : undefined
          if (rejection !== undefined) {
            checkRejection(rejection)
            continue
          }
          const target = transitions ? staticString(result) : undefined
          if (target !== undefined) {
            context.report({
              node: result,
              messageId: "stringResult",
              data: { target },
            })
          } else if (result.type === "ObjectExpression") {
            checkObject(result, role, valid)
          } else if (result.type === "ArrayExpression") {
            context.report({
              node: result,
              messageId: "arrayResult",
              data: { role },
            })
          } else if (
            result.type === "Literal" ||
            result.type === "TemplateLiteral"
          ) {
            context.report({
              node: result,
              messageId: "invalidResult",
              data: { role, text: context.sourceCode.getText(result) },
            })
          }
        }
      },
    })
  },
})
