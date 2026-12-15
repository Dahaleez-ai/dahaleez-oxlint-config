import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { content, mayName } from "../internal/a11y-content.ts"
import { exposure } from "../internal/a11y-visibility.ts"
import { nativeTag } from "../internal/composition-view.ts"
import {
  compositionSchema,
  forComposition,
  propText,
} from "../internal/composition.ts"

export const iconButtonLabel: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description: "Require an accessible name on exposed icon-only buttons.",
    },
    schema: compositionSchema,
    messages: {
      name: "Give this icon button an aria-label, reference its label with aria-labelledby, or add sr-only text.",
    },
  },
  createOnce(context) {
    return forComposition(
      context,
      (element, contract) => {
        const button =
          nativeTag(element) &&
          (element.tag === "button" ||
            propText(context, element, "role") === "button")
        if (
          (!button &&
            contract?.iconOnly !== true &&
            contract?.icon === undefined) ||
          mayName(context, element) ||
          exposure(context, element) !== "visible"
        ) {
          return
        }
        const label = content(
          context,
          element,
          "accessible",
          contract?.icon?.sources
        )
        if (
          label?.text.trim() === "" &&
          (label.icon || contract?.iconOnly === true)
        ) {
          context.report({ node: element.node, messageId: "name" })
        }
      },
      true
    )
  },
})
