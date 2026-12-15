import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import type { UiElement } from "../internal/elements.ts"
import {
  growingItem,
  layoutChildren,
  knownContentLayout,
} from "../internal/layout-content.ts"
import { display, forLayout } from "../internal/layout-elements.ts"

const COLUMN = /^(?:grid-cols-\[|\[grid-template-columns:)(.+)\]$/u
const FRACTION = /^(?:\d+|\d*\.\d+)fr$/u

/** Keep functions atomic. Only expand simple, bounded numeric repeats. */
const columns = (value: string): ReadonlyArray<string> => {
  const tracks: Array<string> = []
  for (const part of value.replaceAll(/_*,_*/gu, ",").split("_")) {
    const repeat = /^repeat\(([1-9]\d?),([^()]+)\)$/u.exec(part)
    if (repeat?.[2] !== undefined && FRACTION.test(repeat[2])) {
      for (let index = 0; index < Number(repeat[1]); index += 1) {
        tracks.push(repeat[2])
      }
    } else if (
      FRACTION.test(part) ||
      /^(?:auto|min-content|max-content|\d*\.?\d+(?:px|rem|em|%|vw)|(?:minmax|fit-content)\([^()]+\))$/u.test(
        part
      )
    ) {
      tracks.push(part)
    } else if (!/^\[[\w-]+\]$/u.test(part)) {
      return []
    }
  }
  return tracks
}

const scrollable = (context: Context, grid: UiElement): boolean => {
  let current: UiElement | undefined = grid
  while (current !== undefined) {
    if (
      !knownContentLayout(context, current) ||
      current.classes.some(({ base }) =>
        /^(?:overflow-(?:x-)?(?:auto|scroll)|w-max|min-w-max)$/u.test(base)
      )
    ) {
      return true
    }
    current = current.parent
  }
  return false
}

const riskyTrack = (
  context: Context,
  grid: UiElement,
  tracks: ReadonlyArray<string>
): string | undefined => {
  const children = layoutChildren(grid)
  let index = 0
  let risk: string | undefined
  for (const node of grid.children) {
    if (node.type === "JSXEmptyExpression") {
      continue
    }
    const item = children.get(node)
    if (
      item === undefined ||
      !knownContentLayout(context, item) ||
      item.classes.some(({ base }) =>
        /^(?:col-|row-|order-|absolute$|fixed$|contents$|hidden$|sr-only$)/u.test(
          base
        )
      )
    ) {
      return undefined
    }
    const track = tracks[index % tracks.length]
    if (
      track !== undefined &&
      FRACTION.test(track) &&
      growingItem(context, item, true)
    ) {
      risk = track
    }
    index += 1
  }
  return risk
}

export const minmaxFrTracks: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Give flexible grid columns a zero minimum when their content can force them wider.",
    },
    schema: [],
    messages: {
      track:
        "Use minmax(0,{{track}}) for the {{track}} column or let its text item shrink with min-w-0.",
    },
  },
  createOnce(context) {
    return forLayout(context, (grid) => {
      for (const { base, variants, node } of grid.classes) {
        const value = COLUMN.exec(base)?.[1]
        if (
          value === undefined ||
          !value.includes("fr") ||
          display(grid, variants) !== "grid" ||
          grid.classes.some((item) =>
            /^(?:grid-flow-|min-w-|\[grid-auto-flow:)/u.test(item.base)
          ) ||
          scrollable(context, grid)
        ) {
          continue
        }
        const tracks = columns(value)
        if (!tracks.some((track) => FRACTION.test(track))) {
          continue
        }
        const track = riskyTrack(context, grid, tracks)
        if (track !== undefined) {
          return { node, messageId: "track", data: { track } }
        }
      }
      return undefined
    })
  },
})
