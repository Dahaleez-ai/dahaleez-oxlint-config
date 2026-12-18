import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import { keyName, memberName } from "../../../lib/ast.ts"
import { effectRef } from "../../../lib/effect-imports.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"
import { resolveConst } from "../internal/bindings.ts"

type Setting = ESTree.Node | "unknown" | undefined

const setting = (
  context: Context,
  input: ESTree.Node,
  name: string,
  seen: Set<ESTree.Node>
): Setting => {
  const node = resolveConst(context, input)
  if (node.type !== "ObjectExpression" || seen.has(node)) {
    return "unknown"
  }
  seen.add(node)
  for (const prop of node.properties.toReversed()) {
    if (prop.type === "SpreadElement") {
      const found = setting(context, prop.argument, name, seen)
      if (found !== undefined) {
        return found
      }
    } else {
      const key = keyName(prop.key, prop.computed)
      if (key === undefined) {
        return "unknown"
      }
      if (key === name) {
        return resolveConst(context, prop.value)
      }
    }
  }
  seen.delete(node)
  return undefined
}

export const cachePolicy: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require an explicit cache lifetime and reject statically unbounded capacities, including local constant options and spreads.",
    },
    schema: [],
    messages: {
      lifetime:
        "Set `timeToLive` explicitly. Effect caches both successes and failures. Use `makeWith` and a zero failure lifetime to retry on the next read.",
      capacity:
        "Set a finite `capacity` so distinct keys cannot exhaust memory.",
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        const ref = effectRef(context, node.callee)
        if (
          !ref ||
          (ref.module !== "Cache" && ref.module !== "ScopedCache") ||
          (ref.member !== "make" && ref.member !== "makeWith")
        ) {
          return
        }
        const options =
          node.arguments[
            ref.module === "Cache" && ref.member === "makeWith" ? 1 : 0
          ]
        if (!options) {
          return
        }
        const ttl = setting(context, options, "timeToLive", new Set())
        if (
          ttl === undefined ||
          (ttl !== "unknown" &&
            (isGlobalNamed(context, ttl, "undefined") ||
              (ttl.type === "UnaryExpression" && ttl.operator === "void")))
        ) {
          context.report({ node: options, messageId: "lifetime" })
        }
        const size = setting(context, options, "capacity", new Set())
        if (
          size !== undefined &&
          size !== "unknown" &&
          (isGlobalNamed(context, size, "Infinity") ||
            (size.type === "MemberExpression" &&
              isGlobalNamed(context, size.object, "Number") &&
              memberName(size) === "POSITIVE_INFINITY"))
        ) {
          context.report({ node: options, messageId: "capacity" })
        }
      },
    }
  },
})
