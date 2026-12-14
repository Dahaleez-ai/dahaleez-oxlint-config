import type {
  Context,
  Diagnostic,
  Ranged,
  VisitorWithHooks,
} from "@oxlint/plugins"

import { forElements } from "./elements.ts"
import type { UiElement } from "./elements.ts"
import { knownClasses } from "./interaction.ts"
import { classBranches } from "./utilities.ts"
import type { Utility } from "./utilities.ts"

/** Several elements can share the same class literal through a constant. */
export const forLayout = (
  context: Context,
  check: (element: UiElement) => Diagnostic | undefined
): VisitorWithHooks => {
  const reported = new WeakSet<Ranged>()
  return forElements(context, (element) => {
    if (
      element.from !== undefined ||
      element.tag === "" ||
      element.opaque ||
      (element.classes.length === 0 && !element.props.has("style"))
    ) {
      return
    }
    for (const classes of classBranches(element.classes)) {
      const diagnostic = check(
        classes === element.classes ? element : { ...element, classes }
      )
      if (diagnostic?.node !== undefined && !reported.has(diagnostic.node)) {
        reported.add(diagnostic.node)
        context.report(diagnostic)
        return
      }
    }
  })
}

export const knownLayout = (context: Context, element: UiElement): boolean =>
  element.from === undefined &&
  element.tag !== "" &&
  !element.opaque &&
  knownClasses(context, element)

/** A responsive utility can override the base, but two unrelated variants need not coexist. */
export const layoutClass = (
  element: UiElement,
  pattern: RegExp,
  variants = ""
): Utility | undefined =>
  element.classes.find(
    (item) => item.variants === variants && pattern.test(item.base)
  ) ??
  (variants === ""
    ? undefined
    : element.classes.find(
        (item) => item.variants === "" && pattern.test(item.base)
      ))

export const display = (
  element: UiElement,
  variants: string
): string | undefined =>
  layoutClass(
    element,
    /^(?:(?:inline-)?(?:block|flex|grid)|inline|table|hidden|contents|flow-root)$/u,
    variants
  )?.base.replace(/^inline-/u, "")

export const VERTICAL_SCROLL: RegExp = /^overflow(?:-y)?-(?:auto|scroll)$/u

export const pixels = (value: string): number | undefined => {
  const match = /^(\d*\.?\d+)(px|rem)$/u.exec(value)
  return match === null
    ? undefined
    : Number(match[1]) * (match[2] === "rem" ? 16 : 1)
}
