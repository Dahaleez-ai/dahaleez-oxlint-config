import type { Context, ESTree } from "@oxlint/plugins"

import { memberName, unwrapChain } from "./ast.ts"
import { isGlobalNamed } from "./scope.ts"

// why: Only active rules mark the program, so the presets compose in either order and respect file overrides.
export const effectClockPrograms: Pick<
  WeakSet<ESTree.Program>,
  "add" | "has"
> = new WeakSet<ESTree.Program>()
export const temporalPrograms: Pick<
  WeakSet<ESTree.Program>,
  "add" | "has"
> = new WeakSet<ESTree.Program>()

export const builtinDate = (context: Context, input: ESTree.Node): boolean => {
  const node = unwrapChain(input)
  return (
    isGlobalNamed(context, node, "Date") ||
    (node.type === "MemberExpression" &&
      memberName(node) === "Date" &&
      isGlobalNamed(context, node.object, "globalThis"))
  )
}
