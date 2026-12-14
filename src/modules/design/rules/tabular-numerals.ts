import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { childValue, propText } from "../internal/composition.ts"
import {
  interaction,
  interactionSchema,
  knownClasses,
} from "../internal/interaction.ts"

export const tabularNumerals: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require tabular figures in financial and statistic value slots.",
    },
    schema: interactionSchema,
    messages: {
      tabularNumerals:
        "Use `tabular-nums` so digits align in this numeric slot.",
    },
  },
  createOnce(context) {
    return interaction(
      context,
      "tabularNumerals",
      (element, contract, report) => {
        const input = element.props.get("data-numeric")
        const numeric =
          input === undefined ? undefined : childValue(context, input)
        const declared =
          numeric?.type === "JSXAttribute" ||
          (numeric?.type === "Literal" &&
            (numeric.value === true ||
              numeric.value === "" ||
              numeric.value === "true" ||
              numeric.value === "financial" ||
              numeric.value === "stat"))
        const slot = propText(context, element, "data-slot")
        if (
          !(
            contract?.tabularNumerals === true ||
            declared ||
            (slot !== undefined &&
              /^(?:stat|currency|financial|amount)-value$/u.test(slot))
          ) ||
          !knownClasses(context, element)
        ) {
          return
        }
        const figures = element.classes.find(
          ({ base, variants }) =>
            variants === "" &&
            /^(?:tabular-nums|proportional-nums|normal-nums)$/u.test(base)
        )
        if (figures?.base !== "tabular-nums") {
          report({
            node: figures?.node ?? element.node,
            messageId: "tabularNumerals",
          })
        }
      },
      true
    )
  },
})
