import type { Context, ESTree, VisitorWithHooks } from "@oxlint/plugins"

import { memberName, staticString, unwrapChain } from "../../../lib/ast.ts"
import { importedMember, importOf } from "../../../lib/imports.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"
import { htmlTag } from "../../../lib/ui.ts"
import { intrinsicTag } from "../../react/internal/jsx.ts"
import { contractProps } from "./contract-props.ts"
import { contractValue } from "./contract-values.ts"

const HTML = new Set(["effect/ui/html"])
const HEAD = new Set(["effect/ui/html/HtmlHead"])

type Check = (tag: string | undefined, name: string, value: ESTree.Node) => void

/** Read explicit presentation props. An unknown props bag alone does not establish a style or paint declaration. */
export const forPresentation = (
  context: Context,
  check: Check,
  styleTag?: (node: ESTree.Node) => void
): VisitorWithHooks => {
  const inspect = (
    node:
      | ESTree.JSXOpeningElement
      | ESTree.MemberExpression
      | ESTree.CallExpression,
    tag?: string
  ): void => {
    if (tag === "style") {
      styleTag?.(node)
    }
    for (const prop of contractProps(context, node, () => undefined)) {
      if (prop.value !== null) {
        check(tag, prop.name, prop.value)
      }
    }
  }

  return {
    JSXOpeningElement(node) {
      inspect(node, intrinsicTag(node))
    },
    MemberExpression(node) {
      const tag = htmlTag(context, node)
      if (tag === undefined) {
        return
      }
      const call = node.parent
      if (
        tag === "el" &&
        call.type === "CallExpression" &&
        call.callee === node
      ) {
        const [name] = call.arguments
        inspect(
          call,
          name === undefined
            ? undefined
            : staticString(contractValue(context, name))
        )
      } else {
        inspect(node, tag)
      }
    },
    CallExpression(node) {
      const callee = unwrapChain(node.callee)
      const root = callee.type === "MemberExpression" ? callee.object : callee
      if (
        styleTag !== undefined &&
        callee.type === "MemberExpression" &&
        memberName(callee) === "style" &&
        importedMember(context, root, HTML) === "HtmlHead"
      ) {
        styleTag(node)
        return
      }
      if (root.type !== "Identifier") {
        return
      }
      const binding = importOf(context, root)
      if (binding === undefined || binding.typeOnly) {
        return
      }
      if (HEAD.has(binding.source)) {
        if (
          styleTag !== undefined &&
          importedMember(context, callee, HEAD) === "style"
        ) {
          styleTag(node)
        }
        return
      }
      if (
        binding.source === "effect/ui/kit" ||
        binding.source.startsWith("effect/ui/kit/")
      ) {
        inspect(node)
      }
    },
  }
}

/** Follow value branches, never predicates. Omitted declarations carry no CSS. */
export const presentationValues = function* (
  context: Context,
  input: ESTree.Node,
  visited?: Set<ESTree.Node>
): Generator<ESTree.Node> {
  const seen = visited ?? new Set<ESTree.Node>()
  const pending = [input]
  for (const part of pending) {
    const node = contractValue(context, part)
    if (seen.has(node)) {
      continue
    }
    seen.add(node)
    if (node.type === "ConditionalExpression") {
      pending.push(node.consequent, node.alternate)
    } else if (node.type === "LogicalExpression") {
      if (node.operator !== "&&") {
        pending.push(node.left)
      }
      pending.push(node.right)
    } else if (
      !isGlobalNamed(context, node, "undefined") &&
      !(
        node.type === "Literal" &&
        (node.value === null || node.value === false)
      ) &&
      staticString(node)?.trim() !== ""
    ) {
      yield node
    }
  }
}
