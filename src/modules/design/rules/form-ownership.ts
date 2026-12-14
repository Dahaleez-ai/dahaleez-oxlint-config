import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { documentView, nativeTag } from "../internal/composition-view.ts"
import { propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"

const submits = (context: Context, element: UiElement): boolean => {
  const type = propText(context, element, "type")?.toLowerCase()
  return element.tag === "button"
    ? !element.props.has("type") || type === "submit"
    : element.tag === "input" && (type === "submit" || type === "image")
}

const formIds = (
  context: Context,
  view: ReadonlyArray<UiElement>
): ReadonlySet<string> | undefined => {
  const ids = new Set<string>()
  for (const element of view) {
    if (element.tag !== "form" || !element.props.has("id")) {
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

export const formOwnership: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require submit controls to reference an existing form in a fully inspectable document.",
    },
    schema: [],
    messages: {
      form: 'Replace `form="{{id}}"` with the ID of a form in this document.',
    },
  },
  createOnce(context) {
    return forElements(context, (root) => {
      if (
        root.parent !== undefined ||
        (root.tag !== "html" && root.tag !== "body") ||
        !nativeTag(root)
      ) {
        return
      }
      const view = documentView(context, root)
      if (view === undefined) {
        return
      }
      const ids = formIds(context, view)
      if (ids === undefined) {
        return
      }
      for (const element of view) {
        const node = element.props.get("form")
        if (node === undefined || !submits(context, element)) {
          continue
        }
        const id = propText(context, element, "form")
        if (id !== undefined && !ids.has(id)) {
          context.report({ node, messageId: "form", data: { id } })
        }
      }
    })
  },
})
