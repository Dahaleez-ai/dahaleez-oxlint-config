import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import {
  memberName,
  memberPropertyName,
  staticString,
  unwrapChain,
} from "../../../lib/ast.ts"
import { isGlobalNamed, variableOf } from "../../../lib/scope.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { CLASS_ATTRIBUTE } from "../../tailwind/internal/classes.ts"
import {
  componentSchema,
  componentUses,
  isContract,
} from "../internal/components.ts"
import type { ComponentContract } from "../internal/components.ts"
import { matches } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"

const isElement = (context: Context, input: ESTree.Node): boolean => {
  const node = unwrapChain(resolveConst(context, input))
  if (node.type === "Identifier") {
    const declaration = variableOf(context, node)?.identifiers[0]
    const annotation =
      declaration?.type === "Identifier"
        ? declaration.typeAnnotation?.typeAnnotation
        : undefined
    return (
      annotation?.type === "TSTypeReference" &&
      annotation.typeName.type === "Identifier" &&
      /^(?:(?:HTML|SVG)\w*)?Element$/u.test(annotation.typeName.name)
    )
  }
  if (node.type === "MemberExpression") {
    return (
      isGlobalNamed(context, node.object, "document") &&
      /^(?:body|head|documentElement)$/u.test(memberName(node) ?? "")
    )
  }
  return (
    node.type === "CallExpression" &&
    node.callee.type === "MemberExpression" &&
    isGlobalNamed(context, node.callee.object, "document") &&
    /^(?:getElementById|querySelector|createElement|createElementNS)$/u.test(
      memberName(node.callee) ?? ""
    )
  )
}

const mutatesStyle = (
  context: Context,
  member: ESTree.MemberExpression
): boolean => {
  const { parent, object } = member
  const property = memberName(member)
  if (parent.type === "AssignmentExpression" && parent.left === member) {
    if (object.type === "MemberExpression" && memberName(object) === "style") {
      return isElement(context, object.object)
    }
    return (
      (property === "className" || property === "style") &&
      isElement(context, object)
    )
  }
  if (parent.type !== "CallExpression" || parent.callee !== member) {
    return false
  }
  const target = memberPropertyName(object)
  if (target === "classList") {
    return /^(?:add|remove|toggle|replace)$/u.test(property ?? "")
  }
  if (target === "style") {
    return property === "setProperty" || property === "removeProperty"
  }
  const [key] = parent.arguments
  return (
    property === "setAttribute" &&
    key !== undefined &&
    /^(?:class|style)$/iu.test(staticString(resolveConst(context, key)) ?? "")
  )
}

export const applicationStyling: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep direct classes, styles and DOM styling in shared primitives when application styling is restricted.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          restrictApplicationStyling: { type: "boolean" },
          components: { type: "array", items: componentSchema },
        },
      },
    ],
    messages: {
      styling:
        "Move `{{prop}}` to a shared primitive or use a component with an explicit styling contract.",
      dom: "Move this DOM styling into a shared primitive and select its variant from the application.",
    },
  },
  createOnce(context) {
    let contracts: ReadonlyArray<ComponentContract> = []
    const contracted = new WeakSet<ESTree.Node>()
    const visitor = forElements(context, (element) => {
      if (
        contracted.has(element.node) ||
        contracts.some((contract) => matches(element, contract))
      ) {
        return
      }
      for (const [prop, node] of element.props) {
        if (CLASS_ATTRIBUTE.test(prop) || prop === "style") {
          context.report({ node, messageId: "styling", data: { prop } })
        }
      }
    })
    return {
      ...visitor,
      before() {
        const [options] = context.options
        if (
          typeof options !== "object" ||
          options === null ||
          Array.isArray(options) ||
          options["restrictApplicationStyling"] !== true
        ) {
          return false
        }
        const components = options["components"]
        contracts = Array.isArray(components)
          ? components.flatMap((item) => (isContract(item) ? [item] : []))
          : []
        return visitor.before?.() !== false
      },
      ImportDeclaration(node) {
        for (const use of componentUses(context, node, contracts)) {
          const { parent } = use.node
          if (
            !use.replaced &&
            parent?.type === "JSXOpeningElement" &&
            parent.name === use.node
          ) {
            contracted.add(parent.parent)
          }
        }
      },
      MemberExpression(node) {
        visitor.MemberExpression?.(node)
        if (mutatesStyle(context, node)) {
          context.report({ node, messageId: "dom" })
        }
      },
    }
  },
})
