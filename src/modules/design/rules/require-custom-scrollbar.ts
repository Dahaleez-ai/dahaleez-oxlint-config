import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import {
  interaction,
  interactionSchema,
  knownClasses,
} from "../internal/interaction.ts"
import { hasClass } from "../internal/layout.ts"

export const requireCustomScrollbar: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Use custom scroll areas only where a component contract requires them.",
    },
    schema: interactionSchema,
    messages: {
      scrollbar:
        "Move scrolling on `{{name}}` into the project’s custom scroll area or apply its scrollbar styling.",
    },
  },
  createOnce(context) {
    return interaction(
      context,
      "customScrollbar",
      (element, contract, report) => {
        if (
          contract?.customScrollbar !== true ||
          !knownClasses(context, element)
        ) {
          return
        }
        const scroll = element.classes.find(
          (item) =>
            /^overflow(?:-[xy])?-(?:scroll|auto)$/u.test(item.base) &&
            !/(?:^|:)forced-colors:/u.test(item.variants)
        )
        if (
          scroll === undefined ||
          hasClass(
            element.classes,
            /^(?:scrollbar(?:-(?!gutter)|$)|\[scrollbar-(?:color|width):)/u,
            scroll.variants
          )
        ) {
          return
        }
        report({
          node: scroll.node,
          messageId: "scrollbar",
          data: { name: contract.name },
        })
      }
    )
  },
})
