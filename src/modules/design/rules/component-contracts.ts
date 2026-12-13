import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { keyName, memberName, staticString } from "../../../lib/ast.ts"
import { htmlTag, jsxValue } from "../../../lib/ui.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { intrinsicTag } from "../../react/internal/jsx.ts"
import {
  attributeName,
  CLASS_ATTRIBUTE,
} from "../../tailwind/internal/classes.ts"
import { componentUses, isContract } from "../internal/components.ts"
import type { ComponentContract } from "../internal/components.ts"

export const componentContracts: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Use configured component imports, supported variants and public styling contracts.",
    },
    schema: [
      {
        type: "array",
        items: {
          type: "object",
          required: ["name", "from"],
          additionalProperties: false,
          properties: {
            name: { type: "string" },
            from: { type: "string" },
            replaces: {
              type: "array",
              items: {
                oneOf: [
                  { type: "string" },
                  {
                    type: "object",
                    required: ["name", "from"],
                    additionalProperties: false,
                    properties: {
                      name: { type: "string" },
                      from: { type: "string" },
                    },
                  },
                ],
              },
            },
            variants: {
              type: "object",
              additionalProperties: {
                type: "array",
                items: { type: "string" },
                minItems: 1,
              },
            },
            allowRestyling: { type: "boolean" },
          },
        },
      },
    ],
    messages: {
      prefer:
        'Use `{{name}}` here. Import it with `import { {{name}} } from "{{from}}"`.',
      variant:
        "Use a supported `{{prop}}` on `{{name}}` from `{{from}}`. Choose {{allowed}}.",
      restyle:
        "Remove `{{prop}}` on `{{name}}` imported from `{{from}}`. {{guidance}}",
    },
  },
  createOnce(context) {
    let contracts: ReadonlyArray<ComponentContract> = []

    const prefer = (
      node: ESTree.Node,
      { name, from }: ComponentContract
    ): void => {
      context.report({ node, messageId: "prefer", data: { name, from } })
    }

    const intrinsic = (node: ESTree.Node, tag: string): void => {
      const contract = contracts.find(
        (item) => item.replaces?.includes(tag) === true
      )
      if (contract !== undefined) {
        prefer(node, contract)
      }
    }

    const check = (
      contract: ComponentContract,
      prop: string,
      node: ESTree.Node,
      input: ESTree.Node | null
    ): void => {
      const { name, from, variants } = contract
      if (
        contract.allowRestyling !== true &&
        (CLASS_ATTRIBUTE.test(prop) || prop === "style")
      ) {
        const names = Object.keys(variants ?? {})
        const guidance =
          names.length === 0
            ? "Change the shared component if it needs another style."
            : `Use its ${names.join(", ")} props instead.`
        context.report({
          node,
          messageId: "restyle",
          data: { name, from, prop, guidance },
        })
        return
      }
      const values = variants?.[prop]
      if (!Array.isArray(values)) {
        return
      }
      const value =
        input === null ? "true" : staticString(resolveConst(context, input))
      if (value !== undefined && !values.includes(value)) {
        context.report({
          node,
          messageId: "variant",
          data: { name, from, prop, allowed: values.join(", ") },
        })
      }
    }

    const inspectCall = (
      node: ESTree.CallExpression,
      contract: ComponentContract
    ): void => {
      for (const arg of node.arguments) {
        const options = resolveConst(context, arg)
        if (options.type !== "ObjectExpression") {
          continue
        }
        for (const part of options.properties) {
          if (part.type === "Property") {
            const prop = keyName(part.key, part.computed)
            if (prop !== undefined) {
              check(contract, prop, part, part.value)
            }
          }
        }
      }
      let current = node
      while (
        current.parent.type === "MemberExpression" &&
        current.parent.object === current &&
        current.parent.parent.type === "CallExpression" &&
        current.parent.parent.callee === current.parent
      ) {
        const { property } = current.parent
        const method = memberName(current.parent)
        current = current.parent.parent
        const [key] = current.arguments
        const prop =
          method === "attr" && key !== undefined ? staticString(key) : method
        if (prop === "class" || prop === "style") {
          check(contract, prop, property, null)
        }
      }
    }

    return {
      before() {
        const [options] = context.options
        contracts = Array.isArray(options)
          ? options.flatMap((option) => (isContract(option) ? [option] : []))
          : []
        return contracts.length > 0
      },
      JSXOpeningElement(node) {
        const tag = intrinsicTag(node)
        if (tag !== undefined) {
          intrinsic(node.name, tag)
        }
      },
      ImportDeclaration(node) {
        for (const use of componentUses(context, node, contracts)) {
          if (use.replaced) {
            prefer(use.node, use.contract)
            continue
          }
          const { parent } = use.node
          if (parent?.type === "CallExpression" && parent.callee === use.node) {
            inspectCall(parent, use.contract)
          }
          if (parent?.type === "JSXOpeningElement") {
            for (const attr of parent.attributes) {
              if (attr.type === "JSXAttribute") {
                check(use.contract, attributeName(attr), attr, jsxValue(attr))
              }
            }
          }
        }
      },
      MemberExpression(node) {
        const tag = htmlTag(context, node)
        if (tag !== undefined) {
          intrinsic(node, tag)
        }
      },
    }
  },
})
