/** Adapted from https://github.com/rlaffers/eslint-plugin-xstate lib/rules/no-ondone-outside-compound-state.js @ 9988c15 (MIT); see THIRD_PARTY_NOTICES.md.
 * walks v6 machine configs from xstate imports; covers v6 `choice` states and the machine root. */
import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { propertyNamed } from "../../../lib/ast.ts"
import { isCompound, machineVisitor, stateType } from "../internal/machine.ts"
import type { StateNode } from "../internal/machine.ts"

const nodeDescription = (
  type: string | undefined,
  kind: StateNode["kind"]
): string => {
  if (type !== undefined) {
    return `a \`${type}\``
  }
  return kind === "machine"
    ? "a machine root without child `states`, which is an atomic"
    : "an atomic"
}

export const noOndoneOutsideCompoundState: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Forbid `onDone` on state nodes that never complete: atomic, final, history and choice states.",
    },
    schema: [],
    messages: {
      onDoneNeverFires:
        "`onDone` on {{kind}} state never fires: it is taken when a final child of a compound or parallel state is reached. Move it to the parent state that has child `states`, or into the `invoke` config if it handles an actor's completion.",
    },
  },
  createOnce(context) {
    return machineVisitor(context, {
      state({ node, kind }) {
        const onDone = propertyNamed(node, "onDone")
        if (onDone === undefined || isCompound(node)) {
          return
        }
        context.report({
          node: onDone,
          messageId: "onDoneNeverFires",
          data: { kind: nodeDescription(stateType(node), kind) },
        })
      },
    })
  },
})
