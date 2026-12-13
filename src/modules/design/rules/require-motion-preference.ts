import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { utilities } from "../internal/utilities.ts"

export const requireMotionPreference: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Respect reduced motion for animations and smooth scrolling.",
    },
    schema: [],
    messages: {
      motion:
        "Gate `{{token}}` with `motion-safe:` or add `{{fallback}}` for people who prefer reduced motion.",
    },
  },
  createOnce(context) {
    return utilities(
      context,
      ({ node, token, variants, base }, group) => {
        const fallback =
          base === "scroll-smooth" ? "scroll-auto" : "animate-none"
        if (
          base !== "scroll-smooth" &&
          (!base.startsWith("animate-") || base === "animate-none")
        ) {
          return undefined
        }
        if (
          variants.split(":").includes("motion-safe") ||
          group.some(
            (other) =>
              other.base === fallback &&
              other.variants.split(":").includes("motion-reduce")
          )
        ) {
          return undefined
        }
        return {
          node,
          messageId: "motion",
          data: { token, fallback: `${variants}motion-reduce:${fallback}` },
        }
      },
      () => /animate-|scroll-smooth/u.test(context.sourceCode.text)
    )
  },
})
