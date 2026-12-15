import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import { findInSubtree, keyName, memberName } from "../../../lib/ast.ts"
import type { FunctionNode } from "../../../lib/ast.ts"
import type { ComponentExport } from "./closed-variants.ts"
import { exportSchema, forContractedExports } from "./closed-variants.ts"

const unused = (
  context: Context,
  fn: FunctionNode,
  binding: ESTree.BindingIdentifier,
  prop?: string
): boolean => {
  const variable = context.sourceCode
    .getDeclaredVariables(fn)
    .find((item) => item.identifiers.includes(binding))
  return (
    variable?.references.every((ref) => {
      if (!ref.isRead()) {
        return true
      }
      const { parent } = ref.identifier
      if (
        prop === undefined ||
        parent.type !== "MemberExpression" ||
        parent.object !== ref.identifier
      ) {
        return false
      }
      const name = memberName(parent)
      return name !== undefined && name !== prop
    }) === true
  )
}

const dropped = (
  context: Context,
  { fn, props }: ComponentExport,
  prop: string,
  declared: boolean
): ESTree.Node | undefined => {
  if (props.type === "Identifier") {
    return declared && unused(context, fn, props, prop) ? props : undefined
  }
  for (const part of props.properties) {
    if (part.type === "RestElement") {
      return undefined
    }
    const key = keyName(part.key, part.computed)
    if (key === undefined) {
      return undefined
    }
    if (key === prop) {
      const value =
        part.value.type === "AssignmentPattern" ? part.value.left : part.value
      return value.type === "Identifier" && unused(context, fn, value)
        ? part.key
        : undefined
    }
  }
  return declared ? props : undefined
}

export const classnamePassthrough: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Forward class props accepted by registered components that allow caller styling.",
    },
    schema: exportSchema,
    messages: {
      dropped:
        "Apply or forward `{{prop}}` on `{{name}}` so callers' allowed classes take effect.",
    },
  },
  createOnce(context) {
    return forContractedExports(context, (component) => {
      const { contract, members, fn } = component
      if (
        contract.allowRestyling !== true &&
        (contract.allowClassGroups?.length ?? 0) === 0 &&
        (contract.allowUtilities?.length ?? 0) === 0
      ) {
        return
      }
      if (
        fn.type !== "ArrowFunctionExpression" &&
        fn.body !== null &&
        findInSubtree(
          fn.body,
          (node) => node.type === "Identifier" && node.name === "arguments"
        ) !== undefined
      ) {
        return
      }
      for (const prop of ["className", "class"]) {
        const signature = members.find(
          (member) =>
            member.type === "TSPropertySignature" &&
            keyName(member.key, member.computed) === prop
        )
        if (signature?.type === "TSPropertySignature") {
          const type = signature.typeAnnotation?.typeAnnotation.type
          if (
            type === "TSNeverKeyword" ||
            type === "TSUndefinedKeyword" ||
            type === "TSNullKeyword"
          ) {
            continue
          }
        }
        const node = dropped(context, component, prop, signature !== undefined)
        if (node !== undefined) {
          context.report({
            node,
            messageId: "dropped",
            data: { name: contract.name, prop },
          })
        }
      }
    })
  },
})
