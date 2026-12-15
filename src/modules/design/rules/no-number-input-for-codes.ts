import { defineRule } from "@oxlint/plugins"
import type { Context, Rule } from "@oxlint/plugins"

import { nativeTag } from "../internal/composition-view.ts"
import { propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"

const code =
  /^(?:otp|pin(?:code)?|onetime(?:code|password)|(?:sms|verification|security|auth|pass)code|zip(?:code)?|postcode|postalcode|(?:credit|debit)?cardnumber|ccnumber|cvc|cvv|phone(?:number)?|mobile(?:number)?|tel(?:ephone)?|رمزالتحقق|الرمزالبريدي|رقمالبطاقة|رقمالهاتف|رقمالجوال)$/u

const identifier = (context: Context, element: UiElement): boolean => {
  const autocomplete =
    propText(context, element, "autoComplete") ??
    propText(context, element, "autocomplete")
  if (
    autocomplete !== undefined &&
    /(?:^|\s)(?:one-time-code|postal-code|cc-number|cc-csc|tel(?:-[a-z-]+)?)(?:\s|$)/iu.test(
      autocomplete
    )
  ) {
    return true
  }
  return ["name", "id", "aria-label", "placeholder"].some((key) => {
    const value = propText(context, element, key)
    return (
      value !== undefined &&
      code.test(value.toLowerCase().replaceAll(/[-_\s]/gu, ""))
    )
  })
}

export const noNumberInputForCodes: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Preserve leading zeros and formatting in codes, card numbers, postcodes and telephone numbers.",
    },
    schema: [],
    messages: {
      code: "Use a text or telephone input for this identifier. Set inputMode to numeric only when it accepts digits alone.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      const node = element.props.get("type")
      if (
        node !== undefined &&
        element.tag === "input" &&
        nativeTag(element) &&
        !element.opaque &&
        propText(context, element, "type")?.toLowerCase() === "number" &&
        identifier(context, element)
      ) {
        context.report({ node, messageId: "code" })
      }
    })
  },
})
