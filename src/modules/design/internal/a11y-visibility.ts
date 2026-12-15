import type { Context, ESTree } from "@oxlint/plugins"

import { keyName, staticString } from "../../../lib/ast.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"
import { nativeTag } from "./composition-view.ts"
import { childValue, propText } from "./composition.ts"
import type { UiElement } from "./elements.ts"

/** HTML boolean attributes are present even when written as the string "false". */
export const flag = (
  context: Context,
  element: UiElement,
  key: string
): boolean | undefined => {
  const prop = element.props.get(key)
  if (prop === undefined) {
    return false
  }
  const value = childValue(context, prop)
  if (value.type === "JSXAttribute" || staticString(value) !== undefined) {
    return true
  }
  if (value.type === "Literal") {
    return Boolean(value.value)
  }
  return isGlobalNamed(context, value, "undefined") ? false : undefined
}

export const enabled = (context: Context, element: UiElement): boolean => {
  if (flag(context, element, "disabled") !== false) {
    return false
  }
  for (
    let parent = element.parent;
    parent !== undefined;
    parent = parent.parent
  ) {
    if (
      parent.tag === "fieldset" &&
      flag(context, parent, "disabled") !== false
    ) {
      return false
    }
  }
  return true
}

const ariaHidden = (
  context: Context,
  element: UiElement
): boolean | undefined => {
  const attr = element.props.get("aria-hidden")
  if (attr === undefined) {
    return false
  }
  const value = childValue(context, attr)
  if (value.type === "JSXAttribute") {
    return true
  }
  if (value.type === "Literal" && typeof value.value !== "string") {
    return value.value === true
  }
  if (isGlobalNamed(context, value, "undefined")) {
    return false
  }
  const text = staticString(value)
  return text === undefined ? undefined : text.toLowerCase() === "true"
}

type Visibility = "hidden" | "invisible" | "visible" | "unknown" | "inherit"

const inlineVisibility = (context: Context, input: ESTree.Node): Visibility => {
  const style = childValue(context, input)
  if (style.type !== "ObjectExpression") {
    return "unknown"
  }
  let display: string | undefined
  let visibility: string | undefined
  for (const prop of style.properties) {
    if (prop.type !== "Property") {
      return "unknown"
    }
    const key = keyName(prop.key, prop.computed)
    if (key === undefined) {
      return "unknown"
    }
    if (key !== "display" && key !== "visibility") {
      continue
    }
    const value = staticString(childValue(context, prop.value))
    if (value === undefined) {
      return "unknown"
    }
    if (key === "display") {
      display = value
    } else {
      visibility = value
    }
  }
  if (display === "none") {
    return "hidden"
  }
  if (visibility === "hidden") {
    return "invisible"
  }
  return visibility === "visible" ? "visible" : "inherit"
}

const visibility = (
  context: Context,
  element: UiElement
): Visibility | "inert" => {
  const inert = flag(context, element, "inert")
  if (inert !== false) {
    return inert === true ? "inert" : "unknown"
  }
  const attr = flag(context, element, "hidden")
  if (attr !== false) {
    return attr === true ? "hidden" : "unknown"
  }
  const style = element.props.get("style")
  const inline =
    style === undefined ? "inherit" : inlineVisibility(context, style)
  const display = element.classes.filter(
    ({ base }) => base === "hidden" || base === "invisible"
  )
  if (display.length === 0) {
    return inline === "inherit" &&
      element.classes.some(({ base }) => base === "visible")
      ? "visible"
      : inline
  }
  const classes = element.props.get("className") ?? element.props.get("class")
  if (
    classes === undefined ||
    staticString(childValue(context, classes)) === undefined ||
    style !== undefined ||
    display.some(
      ({ node, variants }) =>
        node !== childValue(context, classes) || variants !== ""
    )
  ) {
    return "unknown"
  }
  if (
    element.classes.some(({ base }) =>
      /^(?:visible|block|inline(?:-block|-grid|-flex)?|grid|flex|contents|table|flow-root)$/u.test(
        base
      )
    )
  ) {
    return "unknown"
  }
  return display.some(({ base }) => base === "hidden") ? "hidden" : "invisible"
}

type Exposure = "visible" | "aria-hidden" | "hidden" | "inert" | "unknown"

/** aria-hidden keeps keyboard access. Descendants can override visibility, but cannot override display:none. */
export const exposure = (
  context: Context,
  element: UiElement,
  stop?: UiElement
): Exposure => {
  let state: Exposure = "visible"
  let visible = false
  for (
    let item: UiElement | undefined = element;
    item !== undefined && item !== stop;
    item = item.parent
  ) {
    if (item.opaque || (item !== element && !nativeTag(item))) {
      return "unknown"
    }
    const css = visibility(context, item)
    if (css === "unknown" || css === "inert") {
      return css
    }
    visible ||= css === "visible"
    if (css === "hidden" || (css === "invisible" && !visible)) {
      state = "hidden"
      continue
    }
    const aria = ariaHidden(context, item)
    if (aria === undefined && state === "visible") {
      return "unknown"
    }
    if (aria === true && state === "visible") {
      state = "aria-hidden"
    }
  }
  return state
}

export const live = (
  context: Context,
  element: UiElement
): "polite" | "assertive" | undefined => {
  if (!nativeTag(element) || element.opaque) {
    return undefined
  }
  if (element.props.has("aria-live")) {
    const value = propText(context, element, "aria-live")?.toLowerCase()
    return value === "polite" || value === "assertive" ? value : undefined
  }
  const role = propText(context, element, "role")
  if (role === "status" || role === "log") {
    return "polite"
  }
  return role === "alert" ? "assertive" : undefined
}
