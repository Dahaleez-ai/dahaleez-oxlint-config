import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { incomplete } from "../internal/token-kinds.ts"
import { propertyList } from "../internal/transition-values.ts"
import { covers, utilities } from "../internal/utilities.ts"
import type { Utility } from "../internal/utilities.ts"

const state =
  /^(?:(?:group-|peer-)?(?:hover|active|focus|focus-visible|focus-within|checked|disabled|open)|(?:aria|data)-[\w-]+)$/u
const scope = /^(?:(?:sm|md|lg|xl|2xl|motion-safe|dark):)*$/u

const change = (transition: Utility, item: Utility): string | undefined => {
  if (
    !covers(item.node, transition.node) ||
    incomplete(item.node, item.token)
  ) {
    return undefined
  }
  const variants = item.variants.split(":")
  const prefix = transition.variants.split(":")
  if (
    !variants.every((name) => prefix.includes(name) || state.test(name)) ||
    (!variants.some((name) => state.test(name)) &&
      covers(transition.node, item.node)) ||
    !prefix.every((name) => name === "motion-safe" || variants.includes(name))
  ) {
    return undefined
  }
  // why: Tailwind 4 rotate-x/y/z and skew still use transform. Only plain rotate uses rotate.
  return (
    /^-?(scale|translate)(?:-[xyz])?-(?:\d|full$|\[)/u.exec(item.base)?.[1] ??
    /^-?(rotate)-(?:\d|\[)/u.exec(item.base)?.[1]
  )
}

export const transitionCoversChange: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Include individual Tailwind 4 transform properties in custom transition lists.",
    },
    schema: [],
    messages: {
      missing:
        "Add {{properties}} to `{{token}}`. Tailwind 4 changes these properties separately from `transform`.",
    },
  },
  createOnce(context) {
    return utilities(
      context,
      (item, group) => {
        if (
          !/^(?:transition-\[|\[transition-property:)/u.test(item.base) ||
          !scope.test(item.variants) ||
          incomplete(item.node, item.token)
        ) {
          return undefined
        }
        const list = propertyList(item.base)
        if (
          list === undefined ||
          !list.includes("transform") ||
          list.some(
            (name) => name === "all" || name === "" || name.includes(" ")
          ) ||
          group.some(
            (other) =>
              other !== item &&
              /^(?:transition(?:-|$)|\[transition(?:-property)?:|duration-0$)/u.test(
                other.base
              ) &&
              !other.variants.includes("motion-reduce:")
          )
        ) {
          return undefined
        }
        const missing = new Set<string>()
        for (const other of group) {
          const property = change(item, other)
          if (property !== undefined && !list.includes(property)) {
            missing.add(property)
          }
        }
        return missing.size === 0
          ? undefined
          : {
              node: item.node,
              messageId: "missing",
              data: { token: item.token, properties: [...missing].join(", ") },
            }
      },
      () =>
        context.sourceCode.text.includes("transform") ||
        mayImportClasses(context)
    )
  },
})
