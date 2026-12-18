import type {
  Context,
  ESTree,
  RuleOptionsSchema,
  VisitorWithHooks,
} from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { isPlainObject } from "../../../lib/decode.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { forElements } from "./elements.ts"
import type { UiElement } from "./elements.ts"

interface Reference {
  readonly name: string
  readonly from: string
}

interface IconPolicy {
  readonly sources: ReadonlyArray<string>
  /** Non-icon children allowed alongside icons in this slot. */
  readonly companions?: ReadonlyArray<Reference>
  readonly sizes?: ReadonlyArray<string | number>
  readonly slots?: ReadonlyArray<string>
  /** Additional props besides size and slot. */
  readonly props?: ReadonlyArray<string>
}

export interface CompositionContract extends Reference {
  readonly parent?: Reference
  readonly requiredParts?: ReadonlyArray<Reference>
  /** Marks a dialog and identifies the part that supplies its accessible name. */
  readonly dialogTitle?: Reference
  /** Keep the overlay mounted while its open prop is false. */
  readonly persistent?: boolean
  /** Keep children mounted until exit completes. Omit for built-in presence handling. */
  readonly retainOnExit?: boolean
  /** Check the initial loading branch controlled by the loading prop. */
  readonly loadingPlaceholder?: Reference
  readonly iconOnly?: boolean
  /** Restrict icon imports and props in this component's direct child slot. */
  readonly icon?: IconPolicy
}

export interface CompositionOptions {
  readonly components?: ReadonlyArray<CompositionContract>
}

type Schema = Exclude<RuleOptionsSchema, false | Array<unknown>>
const text: Schema = { type: "string", minLength: 1 }
const names: Schema = { type: "array", items: text, minItems: 1 }
const reference: Schema = {
  type: "object",
  required: ["name", "from"],
  additionalProperties: false,
  properties: { name: text, from: text },
}

export const compositionProperties: Record<
  Exclude<keyof CompositionContract, keyof Reference>,
  Schema
> = {
  parent: reference,
  requiredParts: { type: "array", items: reference, minItems: 1 },
  dialogTitle: reference,
  persistent: { type: "boolean" },
  retainOnExit: { type: "boolean" },
  loadingPlaceholder: reference,
  iconOnly: { type: "boolean" },
  icon: {
    type: "object",
    required: ["sources"],
    additionalProperties: false,
    properties: {
      sources: names,
      companions: { type: "array", items: reference },
      slots: names,
      sizes: {
        type: "array",
        minItems: 1,
        items: {
          oneOf: [text, { type: "number", minimum: 0, exclusiveMinimum: true }],
        },
      },
      props: { type: "array", items: text },
    },
  },
}

export const compositionSchema: RuleOptionsSchema = [
  {
    type: "object",
    additionalProperties: false,
    properties: {
      components: {
        type: "array",
        items: {
          type: "object",
          required: ["name", "from"],
          properties: { name: text, from: text, ...compositionProperties },
        },
      },
    },
  },
]

const name = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0

const isReference = (input: unknown): input is Reference =>
  isPlainObject(input) &&
  "name" in input &&
  name(input.name) &&
  "from" in input &&
  name(input.from)

const partReference = (input: unknown): boolean =>
  isReference(input) &&
  Object.keys(input).every((key) => key === "name" || key === "from")

const strings = (value: unknown, allowEmpty = false): boolean =>
  Array.isArray(value) &&
  (allowEmpty || value.length > 0) &&
  value.every((item: unknown) => name(item))

const sizes = (value: unknown): boolean =>
  Array.isArray(value) &&
  value.length > 0 &&
  value.every(
    (item: unknown) =>
      name(item) ||
      (typeof item === "number" && Number.isFinite(item) && item > 0)
  )

const isIcon = (input: unknown): input is IconPolicy =>
  isPlainObject(input) &&
  Object.keys(input).every((key) =>
    ["sources", "slots", "sizes", "props", "companions"].includes(key)
  ) &&
  "sources" in input &&
  strings(input.sources) &&
  (!("companions" in input) ||
    (Array.isArray(input.companions) &&
      input.companions.every((item: unknown) => partReference(item)))) &&
  (!("slots" in input) || strings(input.slots)) &&
  (!("props" in input) || strings(input.props, true)) &&
  (!("sizes" in input) || sizes(input.sizes))

export const isCompositionContract = (
  input: unknown
): input is CompositionContract =>
  isReference(input) &&
  (!("parent" in input) || partReference(input.parent)) &&
  (!("requiredParts" in input) ||
    (Array.isArray(input.requiredParts) &&
      input.requiredParts.length > 0 &&
      input.requiredParts.every((item: unknown) => partReference(item)))) &&
  (!("dialogTitle" in input) || partReference(input.dialogTitle)) &&
  (!("persistent" in input) || typeof input.persistent === "boolean") &&
  (!("retainOnExit" in input) || typeof input.retainOnExit === "boolean") &&
  (!("loadingPlaceholder" in input) ||
    partReference(input.loadingPlaceholder)) &&
  (!("iconOnly" in input) || typeof input.iconOnly === "boolean") &&
  (!("icon" in input) || isIcon(input.icon))

export const matches = (element: UiElement, component: Reference): boolean =>
  element.tag === component.name && element.from === component.from

export const forComposition = (
  context: Context,
  check: (
    element: UiElement,
    contract: CompositionContract | undefined,
    contracts: ReadonlyArray<CompositionContract>
  ) => void,
  native = false
): VisitorWithHooks => {
  let contracts: ReadonlyArray<CompositionContract> = []
  const visitor = forElements(context, (element) => {
    const contract =
      element.from === undefined
        ? undefined
        : contracts.find((item) => matches(element, item))
    if (native || contract !== undefined) {
      check(element, contract, contracts)
    }
  })
  return {
    ...visitor,
    before() {
      const [option] = context.options
      contracts =
        isPlainObject(option) &&
        "components" in option &&
        Array.isArray(option["components"])
          ? option["components"].flatMap((item) =>
              isCompositionContract(item) ? [item] : []
            )
          : []
      return (native || contracts.length > 0) && visitor.before?.() !== false
    },
  }
}

export const propText = (
  context: Context,
  element: UiElement,
  key: string
): string | undefined => {
  const value = element.props.get(key)
  return value === undefined
    ? undefined
    : staticString(resolveConst(context, value))
}

export const childValue = (context: Context, child: ESTree.Node): ESTree.Node =>
  resolveConst(
    context,
    child.type === "JSXExpressionContainer" ? child.expression : child
  )
