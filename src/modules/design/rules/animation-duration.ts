import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { componentSchema } from "../internal/components.ts"
import type { ComponentContract } from "../internal/components.ts"
import { matches } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import {
  interactionContracts,
  interactionLimit,
  sameBranch,
} from "../internal/interaction.ts"
import { utilities } from "../internal/utilities.ts"
import type { Utility } from "../internal/utilities.ts"

const duration = (base: string): number | undefined => {
  const named = /^duration-(\d+)$/u.exec(base)
  if (named) {
    return Number(named[1])
  }
  const arbitrary =
    /^(?:duration-\[|\[transition-duration:)((?:\d*\.)?\d+)(ms|s)\]$/u.exec(
      base
    )
  return arbitrary
    ? Number(arbitrary[1]) * (arbitrary[2] === "s" ? 1000 : 1)
    : undefined
}

const transition = (item: Utility, group: ReadonlyArray<Utility>): boolean => {
  const branch = group.filter((other) => sameBranch(item.node, other.node))
  const applicable = branch.filter(
    ({ variants }) => variants === "" || variants === item.variants
  )
  return (
    !applicable.some(({ base }) => base === "transition-none") &&
    (applicable.some(({ base }) => /^transition(?:-|$)/u.test(base)) ||
      !branch.some(({ base }) => /^animate-(?!none$)/u.test(base)))
  )
}

interface Candidate {
  readonly item: Utility
  readonly ms: number
  readonly limit: number | undefined
}

export const animationDuration: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Limit routine transition durations to the component or project budget.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          maxDurationMs: { type: "number", minimum: 0 },
          components: { type: "array", items: componentSchema },
        },
      },
    ],
    messages: { duration: "Shorten `{{token}}` to {{limit}}ms or less." },
  },
  createOnce(context) {
    let limit = 300
    let contracts: ReadonlyArray<ComponentContract> = []
    // why: A class declaration can be shared by controls with different budgets.
    const candidates = new Map<string, Candidate>()
    const collect = (
      item: Utility,
      group: ReadonlyArray<Utility>,
      budget?: number
    ): void => {
      const ms = duration(item.base)
      if (ms === undefined) {
        return
      }
      const key = `${item.node.range[0]}:${item.token}`
      const previous = candidates.get(key)
      const next = transition(item, group) ? budget : Number.POSITIVE_INFINITY
      if (
        previous?.limit === undefined ||
        (next !== undefined && next < previous.limit)
      ) {
        candidates.set(key, { item, ms, limit: next })
      }
    }
    const classes = utilities(context, (item, group) => {
      collect(item, group)
      return undefined
    })
    const elements = forElements(context, (element) => {
      const budget =
        contracts.find((contract) => matches(element, contract))
          ?.maxDurationMs ?? limit
      for (const item of element.classes) {
        collect(item, element.classes, budget)
      }
    })
    return {
      ...classes,
      ...elements,
      before() {
        candidates.clear()
        limit = interactionLimit(context, "maxDurationMs", 300)
        contracts = interactionContracts(context).filter(
          (contract) => contract.maxDurationMs !== undefined
        )
        return (
          (context.sourceCode.text.includes("duration") ||
            mayImportClasses(context)) &&
          classes.before?.() !== false &&
          elements.before?.() !== false
        )
      },
      CallExpression(node) {
        classes.CallExpression?.(node)
        elements.CallExpression?.(node)
      },
      "Program:exit"(node) {
        elements["Program:exit"]?.(node)
        for (const candidate of candidates.values()) {
          const max = candidate.limit ?? limit
          if (candidate.ms > max) {
            context.report({
              node: candidate.item.node,
              messageId: "duration",
              data: { token: candidate.item.token, limit: max },
            })
          }
        }
        candidates.clear()
      },
    }
  },
})
