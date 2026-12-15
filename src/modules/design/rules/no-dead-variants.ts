import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { nativeTag } from "../internal/composition-view.ts"
import { propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import { incomplete } from "../internal/token-kinds.ts"

const formControl =
  /^(?:button|fieldset|input|optgroup|option|select|textarea)$/u
const textInput = /^(?:text|search|email|password|tel|url)$/iu
const noPseudoElements = new Set([
  "img",
  "textarea",
  "iframe",
  "video",
  "canvas",
])

export const noDeadVariants: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Reject Tailwind variants that cannot match the native element.",
    },
    schema: [],
    messages: {
      dead: "Remove `{{token}}`. The `{{variant}}:` variant cannot apply to this <{{tag}}>.",
    },
  },
  createOnce(context) {
    const elements = forElements(context, (element) => {
      const { tag, classes, props } = element
      if (
        !nativeTag(element) ||
        element.opaque ||
        props.has("is") ||
        tag === "el"
      ) {
        return
      }
      const noContent =
        noPseudoElements.has(tag) ||
        (tag === "input" &&
          (!props.has("type") ||
            textInput.test(propText(context, element, "type") ?? "")))
      for (const { node, token, variants } of classes) {
        // why: Arbitrary and descendant selectors can change the subject of the variant.
        if (/[[*]/u.test(variants) || incomplete(node, token)) {
          continue
        }
        const variant = variants
          .split(":")
          .find(
            (name) =>
              ((name === "disabled" || name === "enabled") &&
                !formControl.test(tag)) ||
              ((name === "before" || name === "after") && noContent)
          )
        if (variant !== undefined) {
          context.report({
            node,
            messageId: "dead",
            data: { token, variant, tag },
          })
        }
      }
    })
    return {
      ...elements,
      before: () =>
        /(?:before|after|enabled|disabled):/u.test(context.sourceCode.text) ||
        mayImportClasses(context),
    }
  },
})
