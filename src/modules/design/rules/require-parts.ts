import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { blank } from "../internal/composition-branches.ts"
import {
  documentView,
  inspectable,
  nativeTag,
} from "../internal/composition-view.ts"
import {
  compositionSchema,
  forComposition,
  matches,
  propText,
} from "../internal/composition.ts"
import { descendants } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"

const hasText = (
  context: Context,
  element: UiElement,
  keys: ReadonlyArray<string>
): boolean =>
  keys.some((key) => {
    const value = element.props.get(key)
    return (
      value !== undefined &&
      value.type !== "JSXAttribute" &&
      !blank(context, value)
    )
  })

const named = (context: Context, element: UiElement): boolean =>
  hasText(context, element, ["aria-label", "title"])

const titleContent = (context: Context, element: UiElement): boolean =>
  named(context, element) ||
  hasText(context, element, ["alt"]) ||
  element.children.some((child) => !blank(context, child))

const labelled = (context: Context, element: UiElement): boolean => {
  const value = element.props.get("aria-labelledby")
  if (
    value === undefined ||
    value.type === "JSXAttribute" ||
    blank(context, value)
  ) {
    return false
  }
  const ids = propText(context, element, "aria-labelledby")
    ?.trim()
    .split(/\s+/u)
  if (ids === undefined) {
    return true
  }
  const view = documentView(context, element)
  if (view === undefined) {
    return true
  }
  return view.some((item) => {
    if (!item.props.has("id")) {
      return false
    }
    const id = propText(context, item, "id")
    return id === undefined || (ids.includes(id) && titleContent(context, item))
  })
}

const nativeDialog = (context: Context, element: UiElement): boolean => {
  if (!nativeTag(element)) {
    return false
  }
  const role = propText(context, element, "role")
  return role === "dialog" || role === "alertdialog" || element.tag === "dialog"
}

export const requireParts: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require declared component parts and accessible names for inspectable dialogs.",
    },
    schema: compositionSchema,
    messages: {
      part: "Include `{{part}}` from `{{from}}` inside `{{name}}`.",
      name: "Give this dialog a nonempty aria-label or title, or reference its title with aria-labelledby.",
    },
  },
  createOnce(context) {
    return forComposition(
      context,
      (element, contract, contracts) => {
        const title = contract?.dialogTitle
        const required = contract?.requiredParts ?? []
        const dialog = title !== undefined || nativeDialog(context, element)
        if (!dialog && required.length === 0) {
          return
        }
        const children = descendants(element)
        if (
          !inspectable(
            context,
            element,
            children,
            (item) =>
              (title !== undefined && matches(item, title)) ||
              required.some((part) => matches(item, part)) ||
              contracts.some(
                (part) =>
                  part.parent !== undefined &&
                  matches(item, part) &&
                  item.parent !== undefined &&
                  matches(item.parent, part.parent)
              )
          )
        ) {
          return
        }
        let missingTitle = false
        for (const part of required) {
          if (children.some((item) => matches(item, part))) {
            continue
          }
          if (title?.name === part.name && title.from === part.from) {
            missingTitle = true
          }
          context.report({
            node: element.node,
            messageId: "part",
            data: { name: element.tag, part: part.name, from: part.from },
          })
        }
        if (
          !dialog ||
          missingTitle ||
          named(context, element) ||
          labelled(context, element)
        ) {
          return
        }
        if (
          title !== undefined &&
          children.some(
            (item) => matches(item, title) && titleContent(context, item)
          )
        ) {
          return
        }
        context.report({ node: element.node, messageId: "name" })
      },
      true
    )
  },
})
