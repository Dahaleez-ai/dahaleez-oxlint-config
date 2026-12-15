import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"
import {
  growingItem,
  growingText,
  layoutChildren,
  knownContentLayout,
} from "../internal/layout-content.ts"
import { display } from "../internal/layout-elements.ts"
import { classBranches } from "../internal/utilities.ts"

const shrinkable = (context: Context, item: UiElement): boolean =>
  (item.tag === "svg" ||
    (item.tag === "input" && propText(context, item, "type") === "checkbox")) &&
  knownContentLayout(context, item) &&
  !item.props.has("hidden") &&
  !item.classes.some(({ base }) =>
    /^(?:shrink|flex-|grow|min-w-|w-full$|absolute$|fixed$|hidden$|sr-only$|animate-pulse$|\[flex(?:-shrink)?:)/u.test(
      base
    )
  )

const pushes = (context: Context, item: UiElement): boolean =>
  !item.classes.some(({ base }) => /^(?:flex-|basis-|shrink-0$)/u.test(base)) &&
  growingItem(context, item, false)

export const noSquashedIcons: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep SVG icons and checkboxes from shrinking beside growing text in a flex row.",
    },
    schema: [],
    messages: {
      shrink: "Add shrink-0 to this flex item so long text cannot squeeze it.",
    },
  },
  createOnce(context) {
    return forElements(context, (row) => {
      if (
        display(row, "") !== "flex" ||
        !knownContentLayout(context, row) ||
        classBranches(row.classes).length !== 1 ||
        row.props.has("asChild") ||
        row.props.has("render") ||
        row.classes.some(
          ({ base, variants }) =>
            /^(?:flex-col|flex-wrap|absolute$|w-(?:fit|max)$|min-w-max$|animate-pulse$)/u.test(
              base
            ) ||
            (variants !== "" &&
              /^(?:shrink-0$|flex-none$|\[flex-shrink:)/u.test(base))
        )
      ) {
        return
      }
      const children = layoutChildren(row)
      if (
        !row.children.some((node) => {
          const child = children.get(node)
          return child === undefined
            ? growingText(context, node, false)
            : pushes(context, child)
        })
      ) {
        return
      }
      for (const node of row.children) {
        const item = children.get(node)
        if (item !== undefined && shrinkable(context, item)) {
          context.report({ node: item.node, messageId: "shrink" })
        }
      }
    })
  },
})
