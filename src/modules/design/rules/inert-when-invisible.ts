import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import {
  hasGuardedAncestor,
  forMotion,
  motionObject,
} from "../internal/motion-jsx.ts"
import type { MotionProps } from "../internal/motion-jsx.ts"

const guarded = (context: Context, props: MotionProps): boolean =>
  ["hidden", "disabled", "inert"].some((name) => {
    const input = props.get(name)
    if (input === undefined) {
      return false
    }
    const value = resolveConst(context, input)
    return (
      value.type !== "Literal" ||
      (value.value !== false && value.value !== null)
    )
  })

const tabbable = (
  context: Context,
  tag: string,
  props: MotionProps
): boolean => {
  const tabIndex = props.get("tabIndex")
  if (tabIndex !== undefined) {
    const index = resolveConst(context, tabIndex)
    return (
      index.type === "Literal" &&
      ((typeof index.value === "number" && index.value >= 0) ||
        (typeof index.value === "string" && /^\d+$/u.test(index.value)))
    )
  }
  if (tag === "input") {
    const type = props.get("type")
    return (
      type === undefined ||
      (staticString(resolveConst(context, type)) ?? "hidden").toLowerCase() !==
        "hidden"
    )
  }
  if (tag === "a") {
    const href = props.get("href")
    return (
      href !== undefined &&
      staticString(resolveConst(context, href)) !== undefined
    )
  }
  return tag === "button" || tag === "select" || tag === "textarea"
}

const concealed = (context: Context, props: MotionProps): boolean => {
  if (guarded(context, props)) {
    return true
  }
  const classes = props.get("className")
  if (classes !== undefined) {
    const text = staticString(resolveConst(context, classes))
    if (
      text === undefined ||
      /focus(?:-visible|-within)?:!?opacity-/u.test(text) ||
      /(?:^|[\s:])!?(?:hidden|invisible|collapse)!?(?:\s|$)/u.test(text)
    ) {
      return true
    }
  }
  if (props.has("style")) {
    const style = motionObject(context, props.get("style"))
    return (
      style === undefined || style.has("visibility") || style.has("display")
    )
  }
  return false
}

export const inertWhenInvisible: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep Motion controls that animate to zero opacity out of the tab order.",
    },
    schema: [],
    messages: {
      focus:
        "This transparent control stays in the tab order. Make it inert, disable it or remove it from the tab order while hidden.",
    },
  },
  createOnce(context) {
    return forMotion(context, ({ opening, props, tag }) => {
      const target = motionObject(context, props.get("animate"))
      const opacity = target?.get("opacity")
      if (
        opacity === undefined ||
        target === undefined ||
        !tabbable(context, tag, props)
      ) {
        return
      }
      const value = resolveConst(context, opacity)
      if (
        value.type !== "Literal" ||
        (value.value !== 0 && value.value !== "0") ||
        ["display", "visibility", "transitionEnd", "transition"].some((key) =>
          target.has(key)
        ) ||
        [
          "whileFocus",
          "onFocus",
          "onAnimationComplete",
          "ref",
          "transition",
        ].some((key) => props.has(key)) ||
        concealed(context, props) ||
        hasGuardedAncestor(opening, (parent) => concealed(context, parent))
      ) {
        return
      }
      context.report({ node: opacity, messageId: "focus" })
    })
  },
})
