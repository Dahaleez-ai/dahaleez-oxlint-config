import type { Context, ESTree, VisitorWithHooks } from "@oxlint/plugins"

import { memberName, staticString, unwrapExpression } from "../../../lib/ast.ts"
import { constInitializer } from "../../../lib/scope.ts"
import { builderValues, jsxValue } from "../../../lib/ui.ts"
import {
  attributeName,
  CLASS_ATTRIBUTE,
  CLASS_BINDING,
  CLASS_MARKER,
  isClassBuilderCall,
} from "./classes.ts"
import { importedClass } from "./imported-classes.ts"

export const mayImportClasses = (context: Context): boolean =>
  /\bfrom\s*["']\.\.?\//u.test(context.sourceCode.text)

export interface ClassText {
  readonly node: ESTree.Node
  readonly text: string
}

const classArguments = (
  context: Context,
  call: ESTree.CallExpression
): ReadonlyArray<ESTree.Node> => {
  if (isClassBuilderCall(context, call)) {
    return call.arguments
  }
  return call.callee.type === "MemberExpression" &&
    memberName(call.callee) === "join" &&
    call.arguments[0] !== undefined &&
    staticString(call.arguments[0]) === " "
    ? [call.callee.object]
    : []
}

/** Expressions contributing classes, without predicates or flag values. */
export const classParts = (
  context: Context,
  value: ESTree.Node,
  mode: "static" | "utilities"
): ReadonlyArray<ESTree.Node> => {
  switch (value.type) {
    case "Identifier": {
      const init = constInitializer(context, value)
      return init === undefined ? [] : [init]
    }
    case "ConditionalExpression":
      return [value.consequent, value.alternate]
    case "LogicalExpression":
      return value.operator === "&&" ? [value.right] : [value.left, value.right]
    case "CallExpression":
      // why: Static checks already visit every builder call, including calls outside a prop.
      if (mode === "static") {
        return value.callee.type === "MemberExpression" &&
          memberName(value.callee) === "join"
          ? [value.callee.object]
          : []
      }
      return classArguments(context, value)
    case "ArrayExpression":
      return value.elements.filter((part) => part !== null)
    case "ObjectExpression":
      return value.properties.flatMap((part) => {
        if (part.type === "SpreadElement") {
          return mode === "static" ? [] : [part.argument]
        }
        return part.computed ||
          (mode === "utilities" && part.key.type === "Literal")
          ? [part.key]
          : []
      })
    case "SpreadElement":
      return [value.argument]
    case "BinaryExpression":
      return value.operator === "+" ? [value.left, value.right] : []
    case "TemplateLiteral":
      return [...value.quasis, ...value.expressions]
    default:
      return []
  }
}

export const classTexts = (
  context: Context,
  values: ReadonlyArray<ESTree.Node>
): ReadonlyArray<ClassText> => {
  const seen = new Set<ESTree.Node>()
  const parts: Array<ClassText> = []
  const visit = (node: ESTree.Node): void => {
    const value = unwrapExpression(node)
    if (seen.has(value)) {
      return
    }
    seen.add(value)
    const text =
      value.type === "TemplateElement"
        ? value.value.cooked
        : (staticString(value) ?? importedClass(context, value))
    if (text !== null && text !== undefined) {
      parts.push({ node: value, text })
      return
    }
    for (const part of classParts(context, value, "utilities")) {
      visit(part)
    }
  }
  for (const value of values) {
    visit(value)
  }
  return parts
}

/** Only descend from a UI class input. Conditions, object flag values and arbitrary calls are opaque. */
export const classVisitor = (
  context: Context,
  check: (parts: ReadonlyArray<ClassText>) => void,
  before?: () => boolean
): VisitorWithHooks => {
  const inspect = (values: ReadonlyArray<ESTree.Node>): void => {
    const parts = classTexts(context, values)
    if (parts.length > 0) {
      check(parts)
    }
  }
  const binding = (node: ESTree.Node): void => {
    const value = unwrapExpression(node)
    if (value.type !== "ObjectExpression") {
      inspect([value])
      return
    }
    for (const part of value.properties) {
      if (part.type === "Property") {
        binding(part.value)
      }
    }
  }
  return {
    VariableDeclarator(node) {
      if (
        node.id.type === "Identifier" &&
        node.init !== null &&
        (CLASS_BINDING.test(node.id.name) ||
          /^(?:styles?|classes|classNames?)$/u.test(node.id.name))
      ) {
        binding(node.init)
      }
    },
    before() {
      return CLASS_MARKER.test(context.sourceCode.text) && (before?.() ?? true)
    },
    JSXAttribute(node) {
      const value = jsxValue(node)
      if (value !== null && CLASS_ATTRIBUTE.test(attributeName(node))) {
        inspect([value])
      }
    },
    CallExpression(node) {
      const values = builderValues(context, node, "class")
      if (values.length > 0) {
        inspect(values)
      }
    },
  }
}
