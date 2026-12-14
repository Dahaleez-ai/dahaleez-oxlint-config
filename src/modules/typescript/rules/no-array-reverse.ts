import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { arrayMutationVisitor } from "../internal/array-receivers.ts"

export const noArrayReverse: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow `Array#reverse`, which reorders in place; Effect's `Array.reverse` and, with types, non-array receivers are allowed.",
    },
    schema: [],
    messages: {
      noArrayReverse:
        "Use the result of `toReversed()` to keep the original array in its current order.",
    },
  },
  createOnce: (context) =>
    arrayMutationVisitor(context, "reverse", "noArrayReverse"),
})
