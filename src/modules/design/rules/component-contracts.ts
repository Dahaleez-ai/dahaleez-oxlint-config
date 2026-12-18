import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { htmlTag } from "../../../lib/ui.ts"
import { intrinsicTag } from "../../react/internal/jsx.ts"
import { CLASS_ATTRIBUTE } from "../../tailwind/internal/classes.ts"
import { variantGuidance } from "../internal/component-variants.ts"
import {
  componentSchema,
  componentUses,
  isContract,
} from "../internal/components.ts"
import type { ComponentContract } from "../internal/components.ts"
import { contractProps } from "../internal/contract-props.ts"
import { contractValues, permitsUtility } from "../internal/contract-values.ts"
import { utility } from "../internal/utilities.ts"

const stylingAllowed = (contract: ComponentContract, prop: string): boolean => {
  if (prop === "style") {
    return (contract.allowStyle ?? contract.allowRestyling) === true
  }
  return (
    !CLASS_ATTRIBUTE.test(prop) ||
    contract.allowRestyling === true ||
    contract.allowClassGroups !== undefined ||
    contract.allowUtilities !== undefined
  )
}

export const componentContracts: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Use configured component imports, supported variants and public styling contracts.",
    },
    schema: [{ type: "array", items: componentSchema }],
    messages: {
      prefer:
        'Use `{{name}}` here. Import it with `import { {{name}} } from "{{from}}"`.',
      preferDefault: 'Use the default component export from "{{from}}" here.',
      variant:
        "Use a supported `{{prop}}` on `{{name}}` from `{{from}}`. Choose {{allowed}}.",
      restyle:
        "Remove `{{prop}}` on `{{name}}` imported from `{{from}}`. {{guidance}}",
      utility: "Remove `{{token}}` from `{{prop}}` on `{{name}}`. {{guidance}}",
      spread:
        "Pass explicit props or a statically known object to `{{name}}` so its contract can be checked.",
      opaque:
        "Use a literal or a finite choice of complete values for `{{prop}}` on `{{name}}`.",
    },
  },
  createOnce(context) {
    let contracts: ReadonlyArray<ComponentContract> = []

    const hints = new Map<ComponentContract, string | undefined>()
    const guidanceFor = (contract: ComponentContract): string | undefined => {
      if (!hints.has(contract)) {
        hints.set(contract, variantGuidance(context, contract))
      }
      return hints.get(contract)
    }

    const prefer = (
      node: ESTree.Node,
      { name, from }: ComponentContract
    ): void => {
      if (name === "default") {
        context.report({ node, messageId: "preferDefault", data: { from } })
      } else {
        context.report({ node, messageId: "prefer", data: { name, from } })
      }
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
      const classes = CLASS_ATTRIBUTE.test(prop)
      if (!stylingAllowed(contract, prop)) {
        const guidance =
          guidanceFor(contract) ??
          "Change the shared component if it needs another style."
        context.report({
          node,
          messageId: "restyle",
          data: { name, from, prop, guidance },
        })
        return
      }
      const values = variants?.[prop]
      if (!classes && !Array.isArray(values)) {
        return
      }
      const { known, opaque } =
        input === null
          ? { known: ["true"], opaque: false }
          : contractValues(context, input, classes ? "class" : "variant")
      if (opaque && contract.strict === true) {
        context.report({ node, messageId: "opaque", data: { name, prop } })
      }
      for (const token of known) {
        if (classes) {
          if (!permitsUtility(contract, utility(node, token))) {
            context.report({
              node,
              messageId: "utility",
              data: {
                name,
                prop,
                token,
                guidance:
                  guidanceFor(contract) ??
                  "Use an allowed utility or change the shared component.",
              },
            })
          }
        } else if (values !== undefined && !values.includes(token)) {
          context.report({
            node,
            messageId: "variant",
            data: { name, from, prop, allowed: values.join(", ") },
          })
          break
        }
      }
    }

    return {
      before() {
        hints.clear()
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
          if (
            (parent?.type === "CallExpression" && parent.callee === use.node) ||
            (parent?.type === "JSXOpeningElement" && parent.name === use.node)
          ) {
            const { contract } = use
            const props = contractProps(
              context,
              parent,
              (spread) => {
                if (contract.strict === true) {
                  context.report({
                    node: spread,
                    messageId: "spread",
                    data: { name: contract.name },
                  })
                }
              },
              contract
            )
            for (const prop of props) {
              check(contract, prop.name, prop.node, prop.value)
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
