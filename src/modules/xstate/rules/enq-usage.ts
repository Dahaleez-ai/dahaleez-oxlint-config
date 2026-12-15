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
import { isUnshadowedGlobal } from "../../../lib/scope.ts"
import { argumentField, enqMethod, functionArgs } from "../internal/args.ts"
import type { FunctionArgs } from "../internal/args.ts"
import { resultBranches, ownReturns } from "../internal/ast.ts"
import { ENQ_ROLES, machineVisitor } from "../internal/machine.ts"
import { rejectionOf } from "../internal/rejection.ts"

const DEFERRING_FUNCTIONS = new Set([
  "queueMicrotask",
  "requestAnimationFrame",
  "requestIdleCallback",
  "setInterval",
  "setTimeout",
])
const DEFERRING_METHODS = new Set(["then", "catch", "finally"])

/** A callback that runs after the transition function has returned: `enq(fn)`, timers and promise handlers. */
const runsLater = (
  context: Context,
  fn: FunctionNode,
  args: FunctionArgs
): boolean => {
  if (fn.async || fn.generator) {
    return true
  }
  const { parent } = fn
  if (
    parent.type !== "CallExpression" ||
    !parent.arguments.some((argument) => argument === fn)
  ) {
    return false
  }
  const callee = unwrapExpression(parent.callee)
  const method = enqMethod(context, parent, args)
  return (
    method === "" ||
    method === "listen" ||
    method === "subscribeTo" ||
    (callee.type === "Identifier" &&
      DEFERRING_FUNCTIONS.has(callee.name) &&
      isUnshadowedGlobal(context, callee)) ||
    DEFERRING_METHODS.has(memberPropertyName(callee) ?? "")
  )
}

export const enqUsage: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Use `enq` the way XState v6 requires: synchronously, after the conditions that reject the event, and with named actions passed rather than called.",
    },
    schema: [],
    messages: {
      deferredEnq:
        "`enq` is only valid while the transition function runs; this call runs later and throws in development (does nothing in production). Call `enq{{method}}(…)` directly in the function body.",
      enqBeforeRejection:
        "XState throws when a rejecting transition queues effects. Return the rejection before calling `enq`.",
      enqBeforeReject:
        "Returning nothing after calling `enq` takes the transition with the queued effects. To allow wildcard or parent transitions, return before calling `enq`.",
      calledAction:
        "`enq(actions.{{name}}(…))` runs the action now, during the transition, and enqueues its return value. Pass the action and its params separately: `enq(actions.{{name}}, params)`.",
    },
  },
  createOnce(context) {
    return machineVisitor(context, {
      function({ fn, role }) {
        const args = functionArgs(fn)
        if (!ENQ_ROLES.has(role) || args.enq === undefined) {
          return
        }
        const statements: Array<
          ESTree.ExpressionStatement | ESTree.VariableDeclaration
        > = []
        walk(fn, (node) => {
          if (node.type !== "CallExpression") {
            return undefined
          }
          const method = enqMethod(context, node, args)
          if (method === undefined) {
            return undefined
          }
          if (node.parent.type === "ExpressionStatement") {
            statements.push(node.parent)
          } else if (
            node.parent.type === "VariableDeclarator" &&
            node.parent.init === node &&
            node.parent.parent.type === "VariableDeclaration"
          ) {
            statements.push(node.parent.parent)
          }
          for (
            let ancestor: ESTree.Node | null = node.parent;
            ancestor !== null && ancestor !== fn;
            ancestor = ancestor.parent
          ) {
            if (
              isFunctionNode(ancestor) &&
              runsLater(context, ancestor, args)
            ) {
              context.report({
                node,
                messageId: "deferredEnq",
                data: { method: method === "" ? "" : `.${method}` },
              })
              break
            }
          }
          const [action] = node.arguments
          const actionCallee =
            action?.type === "CallExpression"
              ? unwrapExpression(action.callee)
              : undefined
          if (
            method === "" &&
            actionCallee?.type === "MemberExpression" &&
            argumentField(context, actionCallee, args) === "actions"
          ) {
            context.report({
              node: action ?? node,
              messageId: "calledAction",
              data: { name: memberPropertyName(actionCallee) ?? "name" },
            })
          }
          return undefined
        })
        if (role !== "transition") {
          return
        }
        const enqueuedBefore = (statement: ESTree.ReturnStatement): boolean =>
          statements.some((enqueue) => {
            const block = enqueue.parent
            if (block.type !== "BlockStatement" || !contains(fn, block)) {
              return false
            }
            const index = block.body.indexOf(enqueue)
            return block.body
              .slice(index + 1)
              .some((later) => contains(later, statement))
          })
        for (const statement of ownReturns(fn)) {
          if (!enqueuedBefore(statement)) {
            continue
          }
          const branches =
            statement.argument === null
              ? [undefined]
              : resultBranches(statement.argument)
          if (
            branches.some(
              (result) =>
                result !== undefined &&
                rejectionOf(context, result, args) !== undefined
            )
          ) {
            context.report({ node: statement, messageId: "enqBeforeRejection" })
          } else if (branches.includes(undefined)) {
            context.report({ node: statement, messageId: "enqBeforeReject" })
          }
        }
      },
    })
  },
})
