import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import {
  hasGuardedAncestor,
  motionHandler,
  forMotion,
  motionObject,
} from "../internal/motion-jsx.ts"
import type { MotionProps } from "../internal/motion-jsx.ts"

const mayRestrictTouch = (context: Context, props: MotionProps): boolean => {
  if (
    props.has("className") ||
    props.has("class") ||
    props.has("id") ||
    props.has("ref")
  ) {
    return true
  }
  const drag = props.get("drag")
  const listener = props.get("dragListener")
  const enabled =
    listener === undefined ? undefined : resolveConst(context, listener)
  if (
    drag !== undefined &&
    !(enabled?.type === "Literal" && enabled.value === false)
  ) {
    const value = resolveConst(context, drag)
    if (value.type !== "Literal" || value.value !== false) {
      return true
    }
  }
  const style = props.get("style")
  if (style === undefined) {
    return false
  }
  const fields = motionObject(context, style)
  const touch = fields?.get("touchAction")
  return (
    fields === undefined ||
    (touch !== undefined &&
      staticString(resolveConst(context, touch)) !== "auto")
  )
}

export const touchActionOnDrag: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Set touch-action for manual Motion pan gestures so browser scrolling does not cancel them.",
    },
    schema: [],
    messages: {
      touch:
        "Set `touch-action` for this pan handler. Allow scrolling on the unused axis or use `none` for two-axis gestures.",
    },
  },
  createOnce(context) {
    return forMotion(context, ({ opening, props }) => {
      const pan = props.get("onPan")
      if (
        pan === undefined ||
        mayRestrictTouch(context, props) ||
        hasGuardedAncestor(opening, (parent) =>
          mayRestrictTouch(context, parent)
        )
      ) {
        return
      }
      const handler = resolveConst(context, pan)
      if (motionHandler(context, handler)) {
        context.report({ node: pan, messageId: "touch" })
      }
    })
  },
})
