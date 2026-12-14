import type { Context, ESTree, RuleOptionsSchema } from "@oxlint/plugins"

import { isPlainObject } from "../../../lib/decode.ts"
import { importUses } from "../../react/internal/react-imports.ts"
import { compositionProperties, isCompositionContract } from "./composition.ts"
import type { CompositionContract } from "./composition.ts"

interface ComponentImport {
  readonly name: string
  readonly from: string
}

export interface ComponentContract extends CompositionContract {
  /** Intrinsic tags and imports this component replaces. */
  readonly replaces?: ReadonlyArray<string | ComponentImport>
  readonly variants?: Readonly<Record<string, ReadonlyArray<string>>>
  /** Suggest linked local cva and tv choices when variants are omitted. Defaults to true. */
  readonly discoverVariants?: boolean
  /** Require inspectable prop spreads, variant values and complete classes. */
  readonly strict?: boolean
  /** Default permission for classes and styles. Defaults to false. */
  readonly allowRestyling?: boolean
  /** Override style permission independently of class permissions. */
  readonly allowStyle?: boolean
  /** Limit allowed classes to these groups and allowUtilities. */
  readonly allowClassGroups?: ReadonlyArray<"placement" | "layout">
  /** Exact utilities or prefixes ending in * (with or without variants). */
  readonly allowUtilities?: ReadonlyArray<string>
  /** Deny even if a group or another permission would allow the utility. */
  readonly forbidUtilities?: ReadonlyArray<string>
  readonly customScrollbar?: boolean
  readonly focusVisible?: boolean
  readonly minHitAreaPx?: number
  readonly cursor?: "pointer" | "default"
  readonly disableLabelSelection?: boolean
  readonly tabularNumerals?: boolean
  readonly tracking?: {
    readonly latin?: ReadonlyArray<string>
    readonly arabic?: ReadonlyArray<string>
  }
  readonly triggerOrigin?: boolean
  readonly iconSwap?: boolean
  readonly textSwap?: boolean
  readonly interruptible?: boolean
  readonly maxDurationMs?: number
}

type Schema = Exclude<RuleOptionsSchema, boolean | Array<unknown>>

const name: Schema = { type: "string", minLength: 1 }

const strings: Schema = { type: "array", items: name }

const componentImport: Schema = {
  type: "object",
  required: ["name", "from"],
  additionalProperties: false,
  properties: { name, from: name },
}

export const componentSchema: Schema = {
  ...componentImport,
  properties: {
    ...componentImport.properties,
    ...compositionProperties,
    replaces: { type: "array", items: { oneOf: [name, componentImport] } },
    variants: {
      type: "object",
      additionalProperties: { ...strings, minItems: 1 },
    },
    discoverVariants: { type: "boolean" },
    strict: { type: "boolean" },
    allowRestyling: { type: "boolean" },
    allowStyle: { type: "boolean" },
    allowClassGroups: {
      type: "array",
      items: { enum: ["placement", "layout"] },
    },
    allowUtilities: strings,
    forbidUtilities: strings,
    customScrollbar: { type: "boolean" },
    focusVisible: { type: "boolean" },
    minHitAreaPx: { type: "number", minimum: 0, exclusiveMinimum: true },
    cursor: { enum: ["pointer", "default"] },
    disableLabelSelection: { type: "boolean" },
    tabularNumerals: { type: "boolean" },
    tracking: {
      type: "object",
      additionalProperties: false,
      properties: { latin: strings, arabic: strings },
    },
    triggerOrigin: { type: "boolean" },
    iconSwap: { type: "boolean" },
    textSwap: { type: "boolean" },
    interruptible: { type: "boolean" },
    maxDurationMs: { type: "number", minimum: 0 },
  },
}

const isImport = (value: unknown): value is ComponentImport =>
  isPlainObject(value) &&
  Object.keys(value).length === 2 &&
  "name" in value &&
  typeof value.name === "string" &&
  value.name.length > 0 &&
  "from" in value &&
  typeof value.from === "string" &&
  value.from.length > 0

const isStrings = (value: unknown): value is ReadonlyArray<string> =>
  Array.isArray(value) &&
  value.every((item: unknown) => typeof item === "string" && item.length > 0)

const validField = (key: string, field: unknown): boolean => {
  switch (key) {
    case "name":
    case "from":
      return typeof field === "string" && field.length > 0
    case "replaces":
      return (
        Array.isArray(field) &&
        field.every((item: unknown) =>
          typeof item === "string" ? item.length > 0 : isImport(item)
        )
      )
    case "variants":
      return (
        isPlainObject(field) &&
        Object.values(field).every(
          (items: unknown) => isStrings(items) && items.length > 0
        )
      )
    case "tracking":
      return (
        isPlainObject(field) &&
        Object.entries(field).every(
          ([script, items]: [string, unknown]) =>
            (script === "latin" || script === "arabic") && isStrings(items)
        )
      )
    case "allowClassGroups":
      return (
        isStrings(field) &&
        field.every((group) => group === "placement" || group === "layout")
      )
    case "allowUtilities":
    case "forbidUtilities":
      return isStrings(field)
    default:
      return validPreference(key, field)
  }
}

const validPreference = (key: string, field: unknown): boolean => {
  if (key === "cursor") {
    return field === "pointer" || field === "default"
  }
  if (key === "minHitAreaPx" || key === "maxDurationMs") {
    return (
      typeof field === "number" &&
      Number.isFinite(field) &&
      (key === "minHitAreaPx" ? field > 0 : field >= 0)
    )
  }
  return (
    Object.hasOwn(compositionProperties, key) ||
    (componentSchema.properties?.[key]?.type === "boolean" &&
      typeof field === "boolean")
  )
}

export const isContract = (value: unknown): value is ComponentContract =>
  isCompositionContract(value) &&
  Object.entries(value).every(([key, field]: [string, unknown]) =>
    validField(key, field)
  )

interface Match {
  readonly contract: ComponentContract
  readonly replaced: boolean
}

interface ComponentUse extends Match {
  readonly node: ESTree.Node
}

const includeAliases = (context: Context, uses: Array<ComponentUse>): void => {
  const visited = new Set<ESTree.VariableDeclarator>()
  for (const use of uses) {
    const { parent } = use.node
    if (
      use.replaced ||
      parent?.type !== "VariableDeclarator" ||
      parent.init !== use.node ||
      parent.id.type !== "Identifier" ||
      parent.parent.type !== "VariableDeclaration" ||
      parent.parent.kind !== "const" ||
      visited.has(parent)
    ) {
      continue
    }
    visited.add(parent)
    for (const variable of context.sourceCode.getDeclaredVariables(parent)) {
      for (const reference of variable.references) {
        if (reference.isRead()) {
          uses.push({ ...use, node: reference.identifier })
        }
      }
    }
  }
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
  if (targets.size === 0 || node.importKind === "type") {
    return []
  }
  const specifier = node.specifiers.find(
    (item) => item.type === "ImportDefaultSpecifier"
  )
  const uses = importUses(context, node, new Set(targets.keys())).flatMap(
    (use) => {
      const match = targets.get(use.name)
      if (match === undefined) {
        return []
      }
      // why: A default export can expose members with different implementations than the named exports.
      if (
        specifier !== undefined &&
        (use.node.type === "JSXMemberExpression" ||
          use.node.type === "MemberExpression") &&
        (use.node.object.type === "JSXIdentifier" ||
          use.node.object.type === "Identifier") &&
        use.node.object.name === specifier.local.name
      ) {
        return [
          {
            ...match,
            node: use.node,
            contract: { ...match.contract, discoverVariants: false },
          },
        ]
      }
      return [{ ...match, node: use.node }]
    }
  )
  const fallback = targets.get("default")
  if (fallback !== undefined && specifier !== undefined) {
    const references = context.sourceCode
      .getDeclaredVariables(specifier)
      .flatMap((variable) => variable.references)
    if (references.length === 0) {
      uses.push({ ...fallback, node: specifier })
    }
    for (const { identifier } of references) {
      if (identifier.parent.type !== "JSXClosingElement") {
        uses.push({ ...fallback, node: identifier })
      }
    }
  }
  includeAliases(context, uses)
  return uses
}

export const registeredNames = (
  components: ReadonlyArray<ComponentContract>,
  from: string
): Set<string> => {
  const names = new Set<string>()
  for (const item of components) {
    const references = [
      item,
      item.parent,
      item.dialogTitle,
      item.loadingPlaceholder,
      ...(item.requiredParts ?? []),
      ...(item.replaces ?? []),
    ]
    for (const ref of references) {
      if (typeof ref === "object" && ref.from === from) {
        names.add(ref.name)
      }
    }
  }
  return names
}
