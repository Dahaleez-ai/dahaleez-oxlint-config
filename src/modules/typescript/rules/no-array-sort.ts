import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { arrayMutationVisitor } from "../internal/array-receivers.ts"

export const noArraySort: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Disallow `Array#sort`, which reorders in place; Effect's `Array.sort` and, with types, non-array receivers are allowed.",
    },
    schema: [],
    messages: {
      noArraySort:
        "Use `toSorted()`: `sort()` reorders the array in place, under every other holder of it.",
    },
  },
  createOnce: (context) => arrayMutationVisitor(context, "sort", "noArraySort"),
})
