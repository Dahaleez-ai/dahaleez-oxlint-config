/** Adapted from https://github.com/rlaffers/eslint-plugin-xstate lib/rules/invoke-usage.js @ 9988c15 (MIT); see THIRD_PARTY_NOTICES.md.
 * rewritten for v6 invoke configs: key validation, `timeout`/`onTimeout`, async `src` and `s.createInvoke`. */
import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import {
  propertyNamed,
  isFunctionNode,
  staticString,
  unwrapExpression,
} from "../../../lib/ast.ts"
import {
  codeList,
  didYouMean,
  hasSpread,
  ownProperties,
  propertyName,
} from "../internal/ast.ts"
import { machineVisitor } from "../internal/machine.ts"
import { constValue } from "../internal/scope.ts"
import { CREATE_INVOKE_KEYS, INVOKE_KEYS } from "../internal/v6-api.ts"

export const invokeUsage: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Enforce v6 invoke configs: an object with `src` and only v6 invoke keys.",
    },
    schema: [],
    messages: {
      stringInvoke:
        "`invoke` takes a config object: write `invoke: { src: '{{src}}' }`.",
      notConfig:
        "`invoke` takes a config object or an array of them: write `invoke: { src: logic, onDone: { target: '…' } }`.",
      missingSrc:
        "This invoke has no `src`: add `src` with actor logic (e.g. `createAsyncLogic({ run })`), the name of logic registered in `actors`, or a function returning either.",
      invalidSrc:
        "`src` must be actor logic, the name of registered logic, or a function returning either; `{{text}}` is none of these.",
      asyncSrc:
        "A plain invoke calls a `src` function as a resolver that must return actor logic; this async function returns a Promise, so the invoke fails. Use `src: createAsyncLogic({ run: async ({ input }) => … })`, or `s.createInvoke({ src: async ({ input }) => … })`.",
      schemasOutsideCreateInvoke:
        "Only `s.createInvoke(...)` accepts `schemas` on an invoke: wrap this config in `s.createInvoke({ ... })` (with `s = setup(...)`), or declare the schemas on the actor logic itself.",
      unknownKey:
        "`{{key}}` is not a v6 invoke key{{suggestion}}. Valid keys: {{valid}}.",
      timeoutWithoutOnTimeout:
        "An invoke `timeout` requires `onTimeout` on the same invoke, e.g. `onTimeout: { target: 'timedOut' }`.",
    },
  },
  createOnce(context) {
    const checkSrc = (
      config: ESTree.ObjectExpression,
      created: boolean
    ): void => {
      const src = propertyNamed(config, "src")
      if (src === undefined) {
        if (!hasSpread(config)) {
          context.report({ node: config, messageId: "missingSrc" })
        }
        return
      }
      const value = unwrapExpression(src.value)
      const resolved = constValue(context, value)
      if (value.type === "Literal" && typeof value.value !== "string") {
        context.report({
          node: src.value,
          messageId: "invalidSrc",
          data: { text: context.sourceCode.getText(src.value) },
        })
      } else if (
        !created &&
        isFunctionNode(resolved) &&
        (resolved.async || resolved.generator)
      ) {
        context.report({ node: src.value, messageId: "asyncSrc" })
      }
    }

    return machineVisitor(context, {
      invoke({ node, config, created }) {
        if (config === undefined) {
          const src = staticString(node)
          if (src !== undefined) {
            context.report({ node, messageId: "stringInvoke", data: { src } })
          } else if (
            isFunctionNode(node) ||
            node.type === "Literal" ||
            node.type === "ArrayExpression"
          ) {
            context.report({ node, messageId: "notConfig" })
          }
          return
        }
        const valid = created ? CREATE_INVOKE_KEYS : INVOKE_KEYS
        for (const property of ownProperties(config)) {
          const key = propertyName(property)
          if (key === undefined || valid.has(key) || key === "systemId") {
            continue
          }
          if (key === "schemas") {
            context.report({
              node: property,
              messageId: "schemasOutsideCreateInvoke",
            })
            continue
          }
          context.report({
            node: property.key,
            messageId: "unknownKey",
            data: {
              key,
              suggestion: didYouMean(key, valid),
              valid: codeList(valid),
            },
          })
        }
        checkSrc(config, created)
        const timeout = propertyNamed(config, "timeout")
        if (
          timeout !== undefined &&
          propertyNamed(config, "onTimeout") === undefined
        ) {
          context.report({
            node: timeout,
            messageId: "timeoutWithoutOnTimeout",
          })
        }
      },
    })
  },
})
