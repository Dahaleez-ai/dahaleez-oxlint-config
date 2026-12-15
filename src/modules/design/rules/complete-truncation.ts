import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { keyName, staticString } from "../../../lib/ast.ts"
import { childValue } from "../internal/composition.ts"
import type { UiElement } from "../internal/elements.ts"
import {
  growingText,
  knownClassInputs,
  knownContentLayout,
} from "../internal/layout-content.ts"
import { display, forLayout } from "../internal/layout-elements.ts"
import { hasClass } from "../internal/layout.ts"
import { classBranches } from "../internal/utilities.ts"

const ELLIPSIS = /^(?:text-ellipsis|\[text-overflow:ellipsis\])$/u
const CLAMP = /^line-clamp-(?:[1-9]\d*|\[.+\]|\(.+\))$/u
const OVERFLOW =
  /^(?:overflow-(?:[xy]-)?(?:hidden|clip|scroll|auto)|\[overflow(?:-[xy])?:(?!visible\]).+\])$/u
const NOWRAP =
  /^(?:whitespace-(?:nowrap|pre)|text-nowrap|\[(?:white-space:(?:nowrap|pre)|text-wrap:nowrap)\])$/u

/** Translate only static style declarations relevant to truncation into CSS property names. */
const declarations = (
  context: Context,
  element: UiElement
): ReadonlyMap<string, string> | undefined => {
  if (!knownClassInputs(context, element)) {
    return undefined
  }
  const properties = new Map<string, string>()
  const style = element.props.get("style")
  if (style === undefined) {
    return properties
  }
  const object = childValue(context, style)
  if (object.type !== "ObjectExpression") {
    return undefined
  }
  for (const part of object.properties) {
    if (part.type !== "Property" || part.computed || part.kind !== "init") {
      return undefined
    }
    const key = keyName(part.key, false)
    if (key === undefined) {
      return undefined
    }
    if (key.startsWith("--")) {
      continue
    }
    const value = childValue(context, part.value)
    const text =
      value.type === "Literal" && typeof value.value === "number"
        ? String(value.value)
        : staticString(value)
    if (text === undefined) {
      return undefined
    }
    properties.set(key.replaceAll("-", "").toLowerCase(), text)
  }
  return properties
}

const complete = (
  element: UiElement,
  css: ReadonlyMap<string, string>,
  variants: string
): boolean => {
  const { classes } = element
  if (
    hasClass(classes, /^(?:truncate|sr-only)$/u, variants) ||
    hasClass(classes, CLAMP, variants)
  ) {
    return true
  }
  const clipped =
    hasClass(classes, OVERFLOW, variants) ||
    ["overflow", "overflowx", "overflowy"].some(
      (key) => css.has(key) && css.get(key) !== "visible"
    )
  const nowrap =
    hasClass(classes, NOWRAP, variants) ||
    /^(?:nowrap|pre)$/u.test(css.get("whitespace") ?? "") ||
    css.get("textwrap") === "nowrap"
  return clipped && nowrap
}

/** Direct flex items are handled by require-flex-min-size. Check a block wrapper only. */
const unboundedWrapper = (
  context: Context,
  item: UiElement
): UiElement | undefined => {
  const wrapper = item.parent
  const row = wrapper?.parent
  if (
    wrapper === undefined ||
    row === undefined ||
    !/^(?:div|section|article|main|aside)$/u.test(wrapper.tag) ||
    !/^(?:p|div|h[1-6])$/u.test(item.tag) ||
    display(row, "") !== "flex" ||
    !knownContentLayout(context, item) ||
    !knownContentLayout(context, wrapper) ||
    !knownContentLayout(context, row) ||
    classBranches(row.classes).length !== 1 ||
    !item.children.some((child) => growingText(context, child, true))
  ) {
    return undefined
  }
  if (
    row.classes.some(({ base }) =>
      /^(?:flex-col|flex-wrap|overflow-|min-w-|w-max$)/u.test(base)
    ) ||
    wrapper.classes.some(({ base }) =>
      /^(?:overflow-|truncate$|line-clamp-|grid|flex|inline|contents$|shrink-|hidden$|@container|contain-)/u.test(
        base
      )
    ) ||
    [item, wrapper].some((part) =>
      part.classes.some(({ base }) =>
        /^(?:(?:min-|max-)?w-|size-|absolute$|fixed$|inline|sr-only$)/u.test(
          base
        )
      )
    )
  ) {
    return undefined
  }
  return wrapper
}

export const completeTruncation: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Complete the overflow, wrapping and box properties needed for text truncation.",
    },
    schema: [],
    messages: {
      ellipsis:
        "Use truncate or pair text-ellipsis with overflow-hidden and whitespace-nowrap.",
      wrapper:
        "Add min-w-0 to this flex item so the text inside it can truncate.",
      clamp:
        "Use line-clamp-{{lines}} to apply the box layout, vertical orientation and clipping together.",
    },
  },
  createOnce(context) {
    return forLayout(context, (element) => {
      const { classes, props } = element
      if (hasClass(classes, /^truncate$/u)) {
        const wrapper = unboundedWrapper(context, element)
        if (wrapper !== undefined) {
          return { node: wrapper.node, messageId: "wrapper" }
        }
      }
      const style = props.get("style")
      if (
        element.tag === "input" ||
        (style === undefined &&
          !classes.some(({ base }) => ELLIPSIS.test(base)))
      ) {
        return undefined
      }
      const css = declarations(context, element)
      if (css === undefined) {
        return undefined
      }
      const lines = css.get("webkitlineclamp")
      if (
        style !== undefined &&
        lines !== undefined &&
        /^[1-9]\d*$/u.test(lines) &&
        !hasClass(classes, CLAMP) &&
        !css.has("display") &&
        !css.has("webkitboxorient") &&
        !hasClass(classes, /^\[(?:display|-webkit-box-orient):/u)
      ) {
        return { node: style, messageId: "clamp", data: { lines } }
      }
      const inline = css.get("textoverflow")
      if (inline !== undefined) {
        return inline === "ellipsis" &&
          style !== undefined &&
          !complete(element, css, "")
          ? { node: style, messageId: "ellipsis" }
          : undefined
      }
      const missing = classes.find(
        ({ base, variants }) =>
          ELLIPSIS.test(base) && !complete(element, css, variants)
      )
      return missing === undefined
        ? undefined
        : { node: missing.node, messageId: "ellipsis" }
    })
  },
})
