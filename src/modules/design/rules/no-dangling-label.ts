import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { documentView } from "../internal/composition-view.ts"
import { propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"

const targets = (
  context: Context,
  view: ReadonlyArray<UiElement>
): ReadonlySet<string> | undefined => {
  const ids = new Set<string>()
  for (const element of view) {
    if (
      !element.props.has("id") ||
      ![
        "button",
        "input",
        "meter",
        "output",
        "progress",
        "select",
        "textarea",
      ].includes(element.tag)
    ) {
      continue
    }
    if (
      element.tag === "input" &&
      propText(context, element, "type")?.toLowerCase() === "hidden"
    ) {
      continue
    }
    const id = propText(context, element, "id")
    if (id === undefined) {
      return undefined
    }
    if (id !== "") {
      ids.add(id)
    }
  }
  return ids
}

export const noDanglingLabel: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require explicit labels to reference a labelable control in a fully inspectable document.",
    },
    schema: [],
    messages: {
      target:
        "Reference the ID of a labelable control in this document instead of `{{id}}`.",
    },
  },
  createOnce(context) {
    return forElements(context, (root) => {
      if (
        root.parent !== undefined ||
        (root.tag !== "body" && root.tag !== "html")
      ) {
        return
      }
      const view = documentView(context, root)
      if (view === undefined) {
        return
      }
      const ids = targets(context, view)
      if (ids === undefined) {
        return
      }
      for (const element of view) {
        if (element.tag !== "label") {
          continue
        }
        const key = element.props.has("htmlFor") ? "htmlFor" : "for"
        const node = element.props.get(key)
        const id = propText(context, element, key)
        if (node !== undefined && id !== undefined && !ids.has(id)) {
          context.report({ node, messageId: "target", data: { id } })
        }
      }
    })
  },
})
