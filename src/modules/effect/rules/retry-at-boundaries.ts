import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { referencedEffectMember } from "../internal/references.ts"

const retries = new Set([
  "Effect.retry",
  "Effect.retryOrElse",
  "HttpClient.retry",
  "HttpClient.retryTransient",
  "Stream.retry",
])

export const retryAtBoundaries: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Restrict raw retries to explicit adapter and retry policy files.",
    },
    schema: [],
    messages: {
      boundary:
        "Move this retry to an adapter registered in `retryBoundaries`. Replaying a whole workflow can duplicate writes. Check idempotency and account for each dispatch.",
    },
  },
  createOnce(context) {
    const check = (node: ESTree.Node): void => {
      const ref = referencedEffectMember(context, node)
      if (ref && retries.has(`${ref.module}.${ref.member}`)) {
        context.report({ node, messageId: "boundary" })
      }
    }
    return { Identifier: check, MemberExpression: check }
  },
})
