import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import {
  interaction,
  interactionSchema,
  knownClasses,
  enabled,
  isAction,
  sameBranch,
} from "../internal/interaction.ts"
import type { Utility } from "../internal/utilities.ts"

const pixels = (value: string | undefined): number | undefined => {
  if (value === "px") {
    return 1
  }
  if (value !== undefined && /^(?:\d*\.)?\d+$/u.test(value)) {
    return Number(value) * 4
  }
  const unit = /^\[((?:\d*\.)?\d+)(px|rem)\]$/u.exec(value ?? "")
  return unit === null
    ? undefined
    : Number(unit[1]) * (unit[2] === "rem" ? 16 : 1)
}

const expanded = (
  classes: ReadonlyArray<Utility>,
  axis: string,
  side: number,
  limit: number
): boolean =>
  classes.some(({ base, variants }) => {
    if (variants === "" && base.startsWith(`min-${axis}-`)) {
      return (pixels(base.slice(6)) ?? 0) >= limit
    }
    if (variants !== "before:" && variants !== "after:") {
      return false
    }
    const inset = /^-inset-(?:([xy])-)?(.+)$/u.exec(base)
    if (
      inset === null ||
      (inset[1] !== undefined && inset[1] !== (axis === "w" ? "x" : "y"))
    ) {
      return false
    }
    return (
      side + 2 * (pixels(inset[2]) ?? 0) >= limit &&
      !classes.some(
        (item) =>
          item.variants === variants && item.base === "pointer-events-none"
      )
    )
  })

export const minHitArea: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require a minimum target size for controls with explicit dimensions.",
    },
    schema: interactionSchema,
    messages: {
      minHitAreaPx:
        "Increase the target to at least {{limit}}px on both axes or expand its hit area.",
    },
  },
  createOnce(context) {
    return interaction(
      context,
      "minHitAreaPx",
      (element, contract, report) => {
        if (
          (!isAction(context, element) && contract === undefined) ||
          !enabled(context, element) ||
          !knownClasses(context, element)
        ) {
          return
        }
        const limit = contract?.minHitAreaPx ?? 24
        const small = element.classes.find(({ node, base, variants }) => {
          if (variants !== "") {
            return false
          }
          const size = /^(size|w|h)-(.+)$/u.exec(base)
          if (size?.[1] === undefined) {
            return false
          }
          const side = pixels(size[2])
          if (side === undefined || side >= limit) {
            return false
          }
          const axes = size[1] === "size" ? ["w", "h"] : [size[1]]
          const branch = element.classes.filter((other) =>
            sameBranch(node, other.node)
          )
          return axes.some((axis) => !expanded(branch, axis, side, limit))
        })
        if (small) {
          report({
            node: small.node,
            messageId: "minHitAreaPx",
            data: { limit },
          })
        }
      },
      true
    )
  },
})
