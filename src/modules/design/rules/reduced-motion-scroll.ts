import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import {
  ancestors,
  contains,
  findInSubtree,
  isFunctionNode,
  keyName,
  memberName,
  staticString,
  unwrapChain,
} from "../../../lib/ast.ts"
import { importedMember } from "../../../lib/imports.ts"
import {
  constInitializer,
  isGlobalNamed,
  isUnshadowedGlobal,
  variableOf,
} from "../../../lib/scope.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"

const react = new Set(["react"])
const windowMethods = /^scroll(?:By|To)?$/u

const domType = (
  context: Context,
  type: ESTree.TSType | undefined
): boolean => {
  if (type?.type === "TSUnionType") {
    const members = type.types.filter(
      (part) =>
        part.type !== "TSNullKeyword" && part.type !== "TSUndefinedKeyword"
    )
    return members.length > 0 && members.every((part) => domType(context, part))
  }
  return (
    type?.type === "TSTypeReference" &&
    type.typeName.type === "Identifier" &&
    /^(?:(?:HTML|SVG)\w*)?Element$/u.test(type.typeName.name) &&
    isUnshadowedGlobal(context, type.typeName)
  )
}

const annotation = (
  context: Context,
  node: Extract<ESTree.Node, { type: "Identifier" }>
): ESTree.TSType | undefined => {
  const id = variableOf(context, node)?.identifiers[0]
  return id?.type === "Identifier"
    ? id.typeAnnotation?.typeAnnotation
    : undefined
}

const domRef = (context: Context, ref: ESTree.Node): boolean => {
  if (ref.type !== "Identifier") {
    return false
  }
  const type = annotation(context, ref)
  if (type?.type === "TSTypeReference") {
    const name = type.typeName
    if (
      (name.type === "Identifier" &&
        /^(?:Mutable)?RefObject$/u.test(name.name)) ||
      (name.type === "TSQualifiedName" &&
        name.left.type === "Identifier" &&
        name.left.name === "React" &&
        /^(?:Mutable)?RefObject$/u.test(name.right.name))
    ) {
      return domType(context, type.typeArguments?.params[0])
    }
  }
  const init = resolveConst(context, ref)
  if (init.type !== "CallExpression") {
    return false
  }
  const method = importedMember(context, init.callee, react)
  return (
    (method === "useRef" ||
      method === "createRef" ||
      isGlobalNamed(context, init.callee, "useRef")) &&
    domType(context, init.typeArguments?.params[0])
  )
}

const domElement = (context: Context, input: ESTree.Node): boolean => {
  const target = unwrapChain(input)
  if (
    target.type === "Identifier" &&
    domType(context, annotation(context, target))
  ) {
    return true
  }
  const node = unwrapChain(resolveConst(context, target))
  if (node.type === "MemberExpression") {
    const name = memberName(node)
    return name === "current"
      ? domRef(context, node.object)
      : (name === "body" ||
          name === "documentElement" ||
          name === "scrollingElement") &&
          isGlobalNamed(context, node.object, "document")
  }
  return (
    node.type === "CallExpression" &&
    node.callee.type === "MemberExpression" &&
    /^(?:getElementById|querySelector|createElement)$/u.test(
      memberName(node.callee) ?? ""
    ) &&
    isGlobalNamed(context, node.callee.object, "document")
  )
}

const domScroll = (context: Context, call: ESTree.CallExpression): boolean => {
  const callee = unwrapChain(call.callee)
  if (callee.type === "Identifier") {
    return (
      windowMethods.test(callee.name) && isUnshadowedGlobal(context, callee)
    )
  }
  if (callee.type !== "MemberExpression") {
    return false
  }
  const name = memberName(callee) ?? ""
  if (!windowMethods.test(name) && name !== "scrollIntoView") {
    return false
  }
  return (
    (name !== "scrollIntoView" &&
      (isGlobalNamed(context, callee.object, "window") ||
        isGlobalNamed(context, callee.object, "globalThis"))) ||
    domElement(context, callee.object)
  )
}

const motionTest = (context: Context, test: ESTree.Node): boolean => {
  const pending = [test]
  const seen = new Set<ESTree.Node>()
  for (const expression of pending) {
    if (seen.has(expression) || seen.size >= 32) {
      continue
    }
    seen.add(expression)
    const motion = findInSubtree(
      expression,
      (node) => {
        if (node.type === "Identifier") {
          if (/reduced?[_-]?motion|motion[_-]?safe/iu.test(node.name)) {
            return true
          }
          const init = constInitializer(context, node)
          if (init !== undefined) {
            pending.push(init)
          }
        }
        return /prefers-reduced-motion/iu.test(staticString(node) ?? "")
      },
      { enterFunctions: false }
    )
    if (motion !== undefined) {
      return true
    }
  }
  return false
}

const exits = (node: ESTree.Statement): boolean => {
  const last = node.type === "BlockStatement" ? node.body.at(-1) : node
  return last?.type === "ReturnStatement" || last?.type === "ThrowStatement"
}

const guarded = (context: Context, call: ESTree.CallExpression): boolean => {
  for (const node of ancestors(call)) {
    if (isFunctionNode(node)) {
      break
    }
    if (
      (node.type === "IfStatement" || node.type === "ConditionalExpression") &&
      !contains(node.test, call) &&
      motionTest(context, node.test)
    ) {
      return true
    }
    if (
      node.type === "LogicalExpression" &&
      contains(node.right, call) &&
      motionTest(context, node.left)
    ) {
      return true
    }
    if (
      node.type === "BlockStatement" &&
      node.body.some(
        (statement) =>
          statement.range[1] <= call.range[0] &&
          statement.type === "IfStatement" &&
          exits(statement.consequent) &&
          motionTest(context, statement.test)
      )
    ) {
      return true
    }
  }
  return false
}

export const reducedMotionScroll: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Respect reduced motion when calling DOM smooth scrolling APIs.",
    },
    schema: [],
    messages: {
      scroll:
        "Check `prefers-reduced-motion` and use `instant` instead of `smooth` when motion is reduced.",
    },
  },
  createOnce(context) {
    return {
      before: () =>
        context.sourceCode.text.includes("scroll") &&
        context.sourceCode.text.includes("behavior"),
      CallExpression(call) {
        const [arg] = call.arguments
        if (arg === undefined || call.arguments.length !== 1) {
          return
        }
        const options = unwrapChain(arg)
        if (options.type !== "ObjectExpression" || !domScroll(context, call)) {
          return
        }
        const behavior = options.properties.findLast((part) => {
          if (part.type === "SpreadElement") {
            return true
          }
          const key = keyName(part.key, part.computed)
          return key === undefined || key === "behavior"
        })
        if (
          behavior?.type === "Property" &&
          keyName(behavior.key, behavior.computed) === "behavior" &&
          staticString(resolveConst(context, behavior.value)) === "smooth" &&
          !guarded(context, call)
        ) {
          context.report({ node: behavior.value, messageId: "scroll" })
        }
      },
    }
  },
})
