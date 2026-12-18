import type { Context, ESTree } from "@oxlint/plugins"

/** All rules share the element index, so positional arguments are a file-level setting. */
export const effectArgs = (
  context: Context,
  call: ESTree.CallExpression,
  from?: string,
  name?: string
): ReadonlyArray<ESTree.Argument> => {
  const args = call.arguments
  const [first] = args
  if (first?.type !== "Identifier" || first.name !== "h") {
    return args
  }
  const modules = context.settings["effectOptionsIndex"]
  const exports =
    from !== undefined &&
    typeof modules === "object" &&
    modules !== null &&
    !Array.isArray(modules)
      ? modules[from]
      : undefined
  const index =
    name !== undefined &&
    typeof exports === "object" &&
    exports !== null &&
    !Array.isArray(exports)
      ? exports[name]
      : undefined
  return args.slice(
    typeof index === "number" && Number.isSafeInteger(index) && index > 0
      ? index
      : 1
  )
}
