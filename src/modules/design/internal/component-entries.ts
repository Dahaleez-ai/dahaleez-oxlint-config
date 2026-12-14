import { realpathSync } from "node:fs"
import { createRequire } from "node:module"
import { isAbsolute, relative, resolve, sep } from "node:path"

import type { parseSync } from "oxc-parser"

import { registeredNames } from "./components.ts"
import type { ComponentContract } from "./components.ts"
import { readBoundedFile } from "./stylesheet-files.ts"

const require = createRequire(import.meta.url)

const exportedNames = (root: string, entry: string): ReadonlyArray<string> => {
  const path = realpathSync(resolve(root, entry))
  const local = relative(root, path)
  if (
    isAbsolute(local) ||
    local.startsWith(`..${sep}`) ||
    local.split(sep).includes("node_modules") ||
    !/\.[cm]?[jt]sx?$/u.test(path)
  ) {
    throw new TypeError(`Expected a local component source for ${entry}.`)
  }
  const source = readBoundedFile(path, 256 * 1024)
  if (!source) {
    throw new Error(`Cannot read component entry ${entry} within 256 KiB.`)
  }
  // oxlint-disable-next-line typescript/no-unsafe-assignment -- Load the parser only for explicitly declared public entries.
  const parser: { readonly parseSync: typeof parseSync } = require("oxc-parser")
  const result = parser.parseSync(path, source.toString("utf8"))
  if (result.errors.length) {
    throw new Error(`Cannot parse component entry ${entry}.`)
  }
  const names = new Set<string>()
  for (const item of result.module.staticExports) {
    for (const { isType, exportName } of item.entries) {
      if (isType) {
        continue
      }
      const kind: string = exportName.kind
      if (kind === "None") {
        throw new Error(
          `Use named exports in ${entry} so component registration can be verified.`
        )
      }
      if (kind === "Default") {
        names.add("default")
      } else if (exportName.name !== null && /^[A-Z]/u.test(exportName.name)) {
        names.add(exportName.name)
      }
    }
  }
  return [...names]
}

export const checkComponentEntries = (
  cwd: string,
  entries: Readonly<Record<string, string>>,
  components: ReadonlyArray<ComponentContract>
): void => {
  const root = realpathSync(cwd)
  for (const [from, path] of Object.entries(entries)) {
    const registered = registeredNames(components, from)
    const missing = exportedNames(root, path).filter(
      (name) => !registered.has(name)
    )
    if (missing.length) {
      throw new Error(
        `@dahaleez/design/registered-components: Register ${missing.join(", ")} exported by ${path} with from set to ${from}.`
      )
    }
  }
}
