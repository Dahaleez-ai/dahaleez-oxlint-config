import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { content } from "../internal/a11y-content.ts"
import { exposure } from "../internal/a11y-visibility.ts"
import { nativeTag } from "../internal/composition-view.ts"
import { propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"

const control = (context: Context, element: UiElement): boolean =>
  nativeTag(element) &&
  (element.tag === "button" ||
    (element.tag === "a" && element.props.has("href")) ||
    /^(?:button|link)$/u.test(propText(context, element, "role") ?? ""))

const normalize = (value: string): string =>
  value
    .normalize("NFKD")
    .toLowerCase()
    .replaceAll(/[^\p{L}\p{N}]/gu, "")

/** Skip mixed scripts and translations whose wording cannot be compared reliably. */
const comparable = (text: string): boolean =>
  /^(?:\p{Script=Latin}|\p{N})+$/u.test(text) ||
  /^(?:\p{Script=Arabic}|\p{N})+$/u.test(text)

export const labelInName: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Include the visible text of a button or link in its accessible name.",
    },
    schema: [],
    messages: {
      label:
        "Include the visible text “{{label}}” in aria-label so voice commands match the control.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      const node = element.props.get("aria-label")
      if (
        node === undefined ||
        element.props.has("aria-labelledby") ||
        !control(context, element) ||
        element.classes.some(({ base }) => base === "sr-only") ||
        exposure(context, element) !== "visible"
      ) {
        return
      }
      const name = propText(context, element, "aria-label")
      if (name === undefined || name.trim() === "") {
        return
      }
      const text = content(context, element, "visible")?.text.trim()
      if (text === undefined) {
        return
      }
      const label = normalize(text)
      const spoken = normalize(name)
      if (
        /\p{L}/u.test(label) &&
        /\p{L}/u.test(spoken) &&
        comparable(label + spoken) &&
        !spoken.includes(label)
      ) {
        context.report({ node, messageId: "label", data: { label: text } })
      }
    })
  },
})
