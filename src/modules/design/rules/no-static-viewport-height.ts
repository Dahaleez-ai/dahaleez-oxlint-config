import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { branchUtilities } from "../internal/utilities.ts"

export const noStaticViewportHeight: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Use a dynamic viewport height for full-height mobile layouts.",
    },
    schema: [],
    messages: {
      height:
        "Replace `{{token}}` with `{{replacement}}` to follow the visible height as mobile browser controls change.",
    },
  },
  createOnce(context) {
    return branchUtilities(
      context,
      ({ base, variants, token, node }, group) => {
        if (
          !/^(?:(?:min-|max-)?h-(?:screen|\[100vh\])|\[(?:min-|max-)?height:100vh\])$/u.test(
            base
          ) ||
          (variants !== "" && !/^max-(?:sm|md):$/u.test(variants))
        ) {
          return undefined
        }
        const dynamic = base.startsWith("[")
          ? base.replace("100vh", "100dvh")
          : base.replace(/(?:screen|\[100vh\])$/u, "dvh")
        if (
          group.some(
            (item) =>
              (item.variants === variants ||
                item.variants === `${variants}supports-[height:100dvh]:`) &&
              (item.base === dynamic ||
                item.base === dynamic.replace("dvh", "[100dvh]"))
          )
        ) {
          return undefined
        }
        return {
          node,
          messageId: "height",
          data: { token, replacement: token.replace(base, dynamic) },
        }
      },
      () =>
        /h-screen|100vh/u.test(context.sourceCode.text) ||
        mayImportClasses(context)
    )
  },
})
