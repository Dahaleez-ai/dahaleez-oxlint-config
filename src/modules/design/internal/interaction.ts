import type {
  Context,
  Diagnostic,
  ESTree,
  Ranged,
  RuleOptionsSchema,
  VisitorWithHooks,
} from "@oxlint/plugins"

import { ancestors, contains } from "../../../lib/ast.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { componentSchema, isContract } from "./components.ts"
import type { ComponentContract } from "./components.ts"
import { matches, propText } from "./composition.ts"
import { contractValues } from "./contract-values.ts"
import { forElements } from "./elements.ts"
import type { UiElement } from "./elements.ts"
import { classBranches } from "./utilities.ts"

export const interactionSchema: RuleOptionsSchema = [
  {
    type: "object",
    additionalProperties: false,
    properties: {
      components: { type: "array", items: componentSchema },
    },
  },
]

export const interactionContracts = (
  context: Context
): ReadonlyArray<ComponentContract> => {
  const [options] = context.options
  const components =
    typeof options === "object" && options !== null && !Array.isArray(options)
      ? options["components"]
      : undefined
  return Array.isArray(components)
    ? components.flatMap((item) => (isContract(item) ? [item] : []))
    : []
}

export const interactionLimit = (
  context: Context,
  key: string,
  fallback: number
): number => {
  const [options] = context.options
  const value =
    typeof options === "object" && options !== null && !Array.isArray(options)
      ? options[key]
      : undefined
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : fallback
}

export const interaction = (
  context: Context,
  field: keyof ComponentContract,
  check: (
    element: UiElement,
    contract: ComponentContract | undefined,
    report: (diagnostic: Diagnostic) => void
  ) => void,
  native = false
): VisitorWithHooks => {
  let contracts: ReadonlyArray<ComponentContract> = []
  let reported = new WeakSet<Ranged>()
  const report = (diagnostic: Diagnostic): void => {
    if (diagnostic.node !== undefined) {
      if (reported.has(diagnostic.node)) {
        return
      }
      reported.add(diagnostic.node)
    }
    context.report(diagnostic)
  }
  const visitor = forElements(context, (element) => {
    if (element.opaque) {
      return
    }
    const contract = contracts.find((item) => matches(element, item))
    if (
      contract !== undefined ||
      (native && element.from === undefined && element.tag !== "")
    ) {
      for (const classes of classBranches(element.classes)) {
        check(
          classes === element.classes ? element : { ...element, classes },
          contract,
          report
        )
      }
    }
  })
  return {
    ...visitor,
    before() {
      reported = new WeakSet()
      contracts = interactionContracts(context).filter(
        (item) => item[field] !== undefined
      )
      return (native || contracts.length > 0) && visitor.before?.() !== false
    },
  }
}

/** A guard in the other arm of a class expression cannot cover this utility. */
export const sameBranch = (node: ESTree.Node, other: ESTree.Node): boolean => {
  if (node === other) {
    return true
  }
  for (const ancestor of ancestors(node)) {
    if (
      ancestor.type === "ConditionalExpression" &&
      contains(ancestor, other) &&
      contains(ancestor.consequent, node) !==
        contains(ancestor.consequent, other)
    ) {
      return false
    }
  }
  return true
}

export const enabled = (context: Context, element: UiElement): boolean =>
  ["disabled", "aria-disabled", "ariaDisabled", "inert"].every((key) => {
    const value = element.props.get(key)
    if (value === undefined) {
      return true
    }
    const node = resolveConst(context, value)
    return (
      node.type === "Literal" &&
      (node.value === false ||
        node.value === null ||
        (key.startsWith("aria") && node.value === "false"))
    )
  })

export const knownClasses = (context: Context, element: UiElement): boolean => {
  const value = element.props.get("className") ?? element.props.get("class")
  return (
    !element.props.has("style") &&
    (value === undefined || !contractValues(context, value, "class").opaque)
  )
}

export const isButton = (context: Context, element: UiElement): boolean =>
  element.tag === "button" ||
  propText(context, element, "role") === "button" ||
  (element.tag === "input" &&
    /^(?:button|reset|submit|image)$/u.test(
      propText(context, element, "type") ?? ""
    ))

export const isAction = (context: Context, element: UiElement): boolean =>
  isButton(context, element) ||
  (element.tag === "a" && element.props.has("href"))
