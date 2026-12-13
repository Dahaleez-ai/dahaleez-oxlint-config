import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { staticString, unwrapExpression } from "../../../lib/ast.ts"
import { builderValues } from "../../../lib/ui.ts"
import { classParts } from "../internal/class-values.ts"
import {
  attributeName,
  checkUi,
  CLASS_ATTRIBUTE,
  CLASS_BINDING,
  isClassBuilderCall,
} from "../internal/classes.ts"

/** Possible edges of a class string. An empty branch leaves the preceding token exposed. */
interface Edges {
  readonly startsToken: boolean
  readonly endsToken: boolean
  readonly mayBeEmpty: boolean
  readonly hasString: boolean
  readonly split: boolean
}

const literal = (text: string): Edges => ({
  startsToken: /^\S/u.test(text),
  endsToken: /\S$/u.test(text),
  mayBeEmpty: text.length === 0,
  hasString: true,
  split: false,
})

const unknownValue: Edges = {
  startsToken: true,
  endsToken: true,
  mayBeEmpty: true,
  hasString: false,
  split: false,
}

const concatenate = (left: Edges, right: Edges): Edges => ({
  startsToken: left.startsToken || (left.mayBeEmpty && right.startsToken),
  endsToken: right.endsToken || (right.mayBeEmpty && left.endsToken),
  mayBeEmpty: left.mayBeEmpty && right.mayBeEmpty,
  hasString: left.hasString || right.hasString,
  split:
    left.split ||
    right.split ||
    ((left.hasString || right.hasString) &&
      left.endsToken &&
      right.startsToken),
})

const alternatives = (left: Edges, right: Edges): Edges => ({
  startsToken: left.startsToken || right.startsToken,
  endsToken: left.endsToken || right.endsToken,
  mayBeEmpty: left.mayBeEmpty || right.mayBeEmpty,
  hasString: left.hasString || right.hasString,
  split: left.split || right.split,
})

const edges = (node: ESTree.Node): Edges => {
  const value = unwrapExpression(node)
  const text = staticString(value)
  if (text !== undefined) {
    return literal(text)
  }
  switch (value.type) {
    case "TemplateLiteral": {
      let result = literal("")
      for (const [index, quasi] of value.quasis.entries()) {
        result = concatenate(
          result,
          literal(quasi.value.cooked ?? quasi.value.raw)
        )
        const expression = value.expressions[index]
        if (expression !== undefined) {
          result = concatenate(result, edges(expression))
        }
      }
      return result
    }
    case "BinaryExpression":
      return value.operator === "+"
        ? concatenate(edges(value.left), edges(value.right))
        : unknownValue
    case "ConditionalExpression":
      return alternatives(edges(value.consequent), edges(value.alternate))
    case "LogicalExpression":
      return alternatives(
        value.operator === "&&" ? literal("") : edges(value.left),
        edges(value.right)
      )
    default:
      return unknownValue
  }
}

export const requireStaticClasses: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require complete Tailwind class names instead of interpolating or concatenating parts of a class.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: { ui: { type: "boolean" } },
      },
    ],
    messages: {
      splitClass:
        "Choose between complete class names such as `p-2` and `p-4` so Tailwind can detect them in the source.",
    },
  },
  createOnce(context) {
    let uiEnabled = false
    const seen = new Set<ESTree.Node>()
    const check = (node: ESTree.Node): void => {
      const value = unwrapExpression(node)
      if (seen.has(value)) {
        return
      }
      seen.add(value)
      if (
        value.type === "BinaryExpression" ||
        value.type === "TemplateLiteral"
      ) {
        if (edges(value).split) {
          context.report({ node: value, messageId: "splitClass" })
        }
        return
      }
      for (const part of classParts(context, value, "static")) {
        check(part)
      }
    }
    return {
      before() {
        uiEnabled = checkUi(context)
        seen.clear()
        const { text } = context.sourceCode
        return text.includes("${") || text.includes("+")
      },
      JSXAttribute(node) {
        if (
          CLASS_ATTRIBUTE.test(attributeName(node)) &&
          node.value?.type === "JSXExpressionContainer"
        ) {
          check(node.value.expression)
        }
      },
      VariableDeclarator(node) {
        if (
          node.id.type === "Identifier" &&
          (CLASS_BINDING.test(node.id.name) ||
            /^(?:classes|classNames?)$/u.test(node.id.name)) &&
          node.init !== null
        ) {
          check(node.init)
        }
      },
      CallExpression(node) {
        if (uiEnabled) {
          for (const argument of builderValues(context, node, "class")) {
            check(argument)
          }
        }
        if (isClassBuilderCall(context, node)) {
          for (const argument of node.arguments) {
            check(argument)
          }
        }
      },
    }
  },
})
