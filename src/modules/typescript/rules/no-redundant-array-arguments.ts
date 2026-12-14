import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import { memberName, unwrapChain } from "../../../lib/ast.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"
import { reportArrayCandidates } from "../internal/array-receivers.ts"
import type { ArrayCandidate } from "../internal/array-receivers.ts"

const ownLength = (receiver: ESTree.Node, count: ESTree.Node): boolean =>
  receiver.type === "Identifier" &&
  count.type === "MemberExpression" &&
  memberName(count) === "length" &&
  count.object.type === "Identifier" &&
  count.object.name === receiver.name

const redundantArgument = (
  context: Context,
  node: ESTree.CallExpression,
  callee: ESTree.MemberExpression
): ESTree.Node | undefined => {
  const method = memberName(callee)
  const [first, count] = node.arguments
  if (
    method === "flat" &&
    node.arguments.length === 1 &&
    first?.type === "Literal" &&
    first.value === 1
  ) {
    return first
  }
  if (
    method !== "splice" ||
    node.arguments.length !== 2 ||
    first?.type === "SpreadElement" ||
    count === undefined
  ) {
    return undefined
  }
  if (isGlobalNamed(context, count, "Infinity")) {
    return count
  }
  if (
    (first?.type === "Literal" || first?.type === "Identifier") &&
    ownLength(callee.object, count)
  ) {
    return count
  }
  return undefined
}

export const noRedundantArrayArguments: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Report a redundant depth of one for array `flat` and an explicit full-tail count for array `splice`. Without types, check only array literals.",
    },
    schema: [],
    messages: {
      flat: "Use `flat()` to flatten one level.",
      splice: "Use `splice(start)` to remove the remaining elements.",
    },
  },
  createOnce(context) {
    const candidates: Array<ArrayCandidate> = []
    return {
      before() {
        candidates.length = 0
        return /flat|splice/u.test(context.sourceCode.text)
      },
      CallExpression(node) {
        const callee = unwrapChain(node.callee)
        if (callee.type !== "MemberExpression") {
          return
        }
        const arg = redundantArgument(context, node, callee)
        if (arg === undefined) {
          return
        }
        candidates.push({
          receiver: callee.object,
          requireType: callee.object.type !== "ArrayExpression",
          report: () => {
            context.report({
              node: arg,
              messageId: node.arguments.length === 1 ? "flat" : "splice",
            })
          },
        })
      },
      "Program:exit"() {
        reportArrayCandidates(context, candidates)
      },
    }
  },
})
