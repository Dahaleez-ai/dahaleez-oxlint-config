import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import { keyName, memberName } from "../../../lib/ast.ts"
import { importOf } from "../../../lib/imports.ts"
import { variableOf } from "../../../lib/scope.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { forMotion, motionObject } from "../internal/motion-jsx.ts"

const measureHook = (context: Context, input: ESTree.Node): boolean => {
  const callee = resolveConst(context, input)
  if (callee.type === "Identifier") {
    const binding = importOf(context, callee)
    return (
      binding !== undefined &&
      !binding.typeOnly &&
      ((binding.source === "react-use-measure" &&
        binding.imported === "default") ||
        (binding.source === "react-use" && binding.imported === "useMeasure"))
    )
  }
  if (
    callee.type !== "MemberExpression" ||
    callee.object.type !== "Identifier" ||
    memberName(callee) !== "useMeasure"
  ) {
    return false
  }
  const binding = importOf(context, callee.object)
  return (
    binding?.source === "react-use" &&
    !binding.typeOnly &&
    binding.imported === undefined
  )
}

const measuredBounds = (
  context: Context,
  input: ESTree.Node
): ESTree.Node | undefined => {
  const ref = resolveConst(context, input)
  if (ref.type !== "Identifier") {
    return undefined
  }
  const variable = variableOf(context, ref)
  const declaration = variable?.defs[0]?.node
  if (
    declaration?.type !== "VariableDeclarator" ||
    declaration.id.type !== "ArrayPattern" ||
    declaration.parent.type !== "VariableDeclaration" ||
    declaration.parent.kind !== "const" ||
    declaration.init?.type !== "CallExpression" ||
    !measureHook(context, declaration.init.callee)
  ) {
    return undefined
  }
  const [target, bounds] = declaration.id.elements
  return target?.type === "Identifier" &&
    variableOf(context, target) === variable
    ? (bounds ?? undefined)
    : undefined
}

const readsDimension = (
  context: Context,
  bounds: ESTree.Node,
  axis: string,
  input: ESTree.Node
): boolean => {
  const value = resolveConst(context, input)
  if (
    bounds.type === "Identifier" &&
    value.type === "MemberExpression" &&
    memberName(value) === axis
  ) {
    const object = resolveConst(context, value.object)
    return (
      object.type === "Identifier" &&
      variableOf(context, object) === variableOf(context, bounds)
    )
  }
  if (bounds.type !== "ObjectPattern" || value.type !== "Identifier") {
    return false
  }
  return bounds.properties.some(
    (part) =>
      part.type === "Property" &&
      keyName(part.key, part.computed) === axis &&
      part.value.type === "Identifier" &&
      variableOf(context, part.value) === variableOf(context, value)
  )
}

export const noMeasureOnAnimated: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Prevent a Motion element from animating a dimension from its own useMeasure ref.",
    },
    schema: [],
    messages: {
      measure:
        "Measure an inner element and animate the wrapper's `{{axis}}` to avoid measuring the animation itself.",
    },
  },
  createOnce(context) {
    return forMotion(context, ({ props }) => {
      const ref = props.get("ref")
      const target = motionObject(context, props.get("animate"))
      if (ref === undefined || target === undefined) {
        return
      }
      const bounds = measuredBounds(context, ref)
      if (bounds === undefined) {
        return
      }
      for (const axis of ["height", "width"]) {
        const value = target.get(axis)
        if (
          value !== undefined &&
          readsDimension(context, bounds, axis, value)
        ) {
          context.report({ node: value, messageId: "measure", data: { axis } })
        }
      }
    })
  },
})
