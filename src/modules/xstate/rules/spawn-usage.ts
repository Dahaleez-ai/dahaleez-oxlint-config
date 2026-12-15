/** Adapted from https://github.com/rlaffers/eslint-plugin-xstate lib/rules/spawn-usage.js @ 9988c15 (MIT); see THIRD_PARTY_NOTICES.md.
 * rewritten for v6, where `spawn` exists only on the context initializer and as `enq.spawn`. */
import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import {
  propertyNamed,
  staticString,
  walk,
  unwrapExpression,
} from "../../../lib/ast.ts"
import { enqMethod, functionArgs } from "../internal/args.ts"
import { ENQ_ROLES, machineVisitor } from "../internal/machine.ts"
import { bindsTo } from "../internal/scope.ts"

const spawnId = (call: ESTree.CallExpression): string | undefined => {
  const options =
    call.arguments[1] === undefined
      ? undefined
      : unwrapExpression(call.arguments[1])
  const id =
    options?.type === "ObjectExpression"
      ? propertyNamed(options, "id")
      : undefined
  return id === undefined ? undefined : staticString(id.value)
}

/** The block whose statements run in sequence around `node`; spawns in different branches never both run. */
const enclosingBlock = (
  node: ESTree.Node
): ESTree.BlockStatement | undefined => {
  for (let current = node; current.parent !== null; current = current.parent) {
    if (current.parent.type === "BlockStatement") {
      return current.parent
    }
    if (
      current.parent.type === "IfStatement" ||
      current.parent.type === "ConditionalExpression"
    ) {
      return undefined
    }
  }
  return undefined
}

export const spawnUsage: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Enforce v6 spawning: `spawn(actors.name)` in the context initializer, `enq.spawn(...)` in transitions, and distinct child ids.",
    },
    schema: [],
    messages: {
      spawnByName:
        "The context initializer's `spawn` accepts actor logic only: replace `spawn('{{name}}')` with `spawn(actors.{{name}})`, taking `actors` from the same argument.",
      spawnFromArgs:
        "{{role}} functions receive no `spawn` argument in v6: take `enq` as the second parameter and call `enq.spawn(logic, { id, input })`.",
      duplicateId:
        "A child with id `{{id}}` is already spawned earlier in this function; spawning a second live child with the same id throws. Give each child a distinct id, e.g. one derived from an id in the event.",
    },
  },
  createOnce(context) {
    return machineVisitor(context, {
      function({ fn, role }) {
        const args = functionArgs(fn)
        const spawn = args.fields.get("spawn")
        if (role === "context") {
          if (spawn === undefined) {
            return
          }
          walk(fn, (node) => {
            if (node.type !== "CallExpression") {
              return
            }
            const callee = unwrapExpression(node.callee)
            const [first] = node.arguments
            const name = first === undefined ? undefined : staticString(first)
            if (
              name !== undefined &&
              callee.type === "Identifier" &&
              bindsTo(context, callee, spawn)
            ) {
              context.report({ node, messageId: "spawnByName", data: { name } })
            }
          })
          return
        }
        if (!ENQ_ROLES.has(role)) {
          return
        }
        if (spawn !== undefined) {
          context.report({
            node: spawn,
            messageId: "spawnFromArgs",
            data: {
              role: role === "transition" ? "Transition" : `\`${role}\``,
            },
          })
        }
        const spawned = new Set<string>()
        walk(fn, (node) => {
          if (
            node.type !== "CallExpression" ||
            enqMethod(context, node, args) !== "spawn"
          ) {
            return
          }
          const id = spawnId(node)
          const block = enclosingBlock(node)
          if (id === undefined || block === undefined) {
            return
          }
          const key = `${block.start}:${id}`
          if (spawned.has(key)) {
            context.report({ node, messageId: "duplicateId", data: { id } })
          }
          spawned.add(key)
        })
      },
    })
  },
})
