import type { Context, ESTree } from "@oxlint/plugins"

import { isPlainObject } from "../../../lib/decode.ts"
import { importUses } from "../../react/internal/react-imports.ts"

interface ComponentImport {
  readonly name: string
  readonly from: string
}

export interface ComponentContract extends ComponentImport {
  /** Intrinsic tags and imports this component replaces. */
  readonly replaces?: ReadonlyArray<string | ComponentImport>
  readonly variants?: Readonly<Record<string, ReadonlyArray<string>>>
  /** Permit class and style overrides. Defaults to false. */
  readonly allowRestyling?: boolean
}

const isImport = (value: unknown): value is ComponentImport =>
  isPlainObject(value) &&
  "name" in value &&
  typeof value.name === "string" &&
  "from" in value &&
  typeof value.from === "string"

export const isContract = (value: unknown): value is ComponentContract =>
  isImport(value) &&
  (!("replaces" in value) ||
    (Array.isArray(value.replaces) &&
      value.replaces.every(
        (item: unknown) => typeof item === "string" || isImport(item)
      ))) &&
  (!("variants" in value) ||
    (isPlainObject(value.variants) &&
      Object.values(value.variants).every(
        (items: unknown) =>
          Array.isArray(items) &&
          items.every((item: unknown) => typeof item === "string")
      ))) &&
  (!("allowRestyling" in value) || typeof value.allowRestyling === "boolean")

interface Match {
  readonly contract: ComponentContract
  readonly replaced: boolean
}

interface ComponentUse extends Match {
  readonly node: ESTree.Node
}

/** Use the same value references as React's prefer-design-system, including unused named imports. */
export const componentUses = (
  context: Context,
  node: ESTree.ImportDeclaration,
  contracts: ReadonlyArray<ComponentContract>
): ReadonlyArray<ComponentUse> => {
  const targets = new Map<string, Match>()
  for (const contract of contracts) {
    if (contract.from === node.source.value) {
      targets.set(contract.name, { contract, replaced: false })
    }
    for (const target of contract.replaces ?? []) {
      if (typeof target !== "string" && target.from === node.source.value) {
        targets.set(target.name, { contract, replaced: true })
      }
    }
  }
  if (targets.size === 0) {
    return []
  }
  return importUses(context, node, new Set(targets.keys())).flatMap((use) => {
    const match = targets.get(use.name)
    return match === undefined ? [] : [{ ...match, node: use.node }]
  })
}
