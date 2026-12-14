import { basename } from "node:path"

import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { keyName, unwrapChain } from "../../../lib/ast.ts"
import { stringListOption } from "../../../lib/options.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"

const config = /^oxlint\.config\.[cm]?[jt]s$/u
const directive =
  /(?:^|\n)[\t *]*(?:oxlint|eslint)-disable(?:-next-line|-line)?(?=\s|$)([^\n]*)/gu

export const noWeakenedLint: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Reject local suppressions and weakened Oxlint settings for protected design rules.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          protectedRules: { type: "array", items: { type: "string" } },
        },
      },
    ],
    messages: {
      severity:
        "Keep {{rule}} at error severity. This rule is protected by project policy.",
      disable:
        "Remove this suppression. It disables the protected rule {{rule}}.",
    },
  },
  createOnce(context) {
    let locked: ReadonlyArray<string> = []
    let isConfig = false
    return {
      before() {
        locked = stringListOption(context, "protectedRules") ?? []
        isConfig = config.test(basename(context.filename))
        return (
          locked.length > 0 &&
          (isConfig || context.sourceCode.text.includes("-disable"))
        )
      },
      Program() {
        for (const comment of context.sourceCode.getAllComments()) {
          for (const match of comment.value.matchAll(directive)) {
            const targets =
              (match[1] ?? "")
                .split(/\s+--(?:\s|$)/u, 1)[0]
                ?.trim()
                .split(/[,\s]+/u) ?? []
            const rule = locked.find(
              (id) => (targets[0] ?? "") === "" || targets.includes(id)
            )
            if (rule !== undefined) {
              context.report({
                node: comment,
                messageId: "disable",
                data: { rule },
              })
            }
          }
        }
      },
      Property(node) {
        if (!isConfig) {
          return
        }
        const rule = keyName(node.key, node.computed)
        if (rule === undefined || !locked.includes(rule)) {
          return
        }
        const value = resolveConst(context, unwrapChain(node.value))
        const severity =
          value.type === "ArrayExpression" ? value.elements[0] : value
        if (!severity) {
          return
        }
        const setting = resolveConst(context, severity)
        if (
          setting.type === "Literal" &&
          ["off", "allow", "warn", 0, 1].some((item) => item === setting.value)
        ) {
          context.report({ node, messageId: "severity", data: { rule } })
        }
      },
    }
  },
})
