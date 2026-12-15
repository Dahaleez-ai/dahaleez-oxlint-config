import { defineRule } from "@oxlint/plugins"
import type { Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"
import { knownClasses } from "../internal/interaction.ts"
import {
  analyzeTheme,
  themeEntry,
  tokenSchema,
} from "../internal/theme-utilities.ts"
import type { Match } from "../internal/theme-worker.ts"
import { classBranches } from "../internal/utilities.ts"
import type { Utility } from "../internal/utilities.ts"

type Mode = "light" | "dark"
type Group = ReadonlyArray<Utility>
type Results = ReadonlyMap<string, Match>

const hasText = (element: UiElement): boolean =>
  element.children.some((child) => {
    const text = child.type === "JSXText" ? child.value : staticString(child)
    return text !== undefined && text.trim() !== ""
  })

const eligible = (element: UiElement): boolean => {
  for (
    let current: UiElement | undefined = element;
    current;
    current = current.parent
  ) {
    if (
      ["inert", "disabled", "hidden", "aria-disabled"].some((prop) =>
        current.props.has(prop)
      )
    ) {
      return false
    }
  }
  return true
}

const color = (
  group: Group,
  matches: Results,
  prefix: string,
  mode: Mode
): number | undefined => {
  const candidates = group.filter(
    ({ base, variants }) =>
      base.startsWith(prefix) &&
      (variants === "" || (mode === "dark" && variants === "dark:")) &&
      !/^text-(?:xs|sm|base|lg|(?:\d+)?xl|left|right|start|end|center|justify|wrap|nowrap|balance|pretty|ellipsis|clip|\[\d+(?:\.\d+)?(?:px|rem)\])$/u.test(
        base
      )
  )
  const dark = candidates.filter(({ variants }) => variants === "dark:")
  const active = dark.length > 0 ? dark : candidates
  const [item] = active
  return active.length === 1 && item
    ? matches.get(item.token)?.[mode]
    : undefined
}

const minimum = (group: Group): number => {
  // why: Large or inherited text can qualify for the lower WCAG AA threshold.
  const ordinary = group.some(
    ({ base, variants }) =>
      variants === "" &&
      /^text-(?:xs|sm|base|\[(?:[1-9]|1[0-8])px\])$/u.test(base)
  )
  return ordinary ? 4.5 : 3
}

const failure = (
  group: Group,
  matches: Results,
  mode: Mode
): string | undefined => {
  const fg = color(group, matches, "text-", mode)
  const bg = color(group, matches, "bg-", mode)
  if (fg === undefined || bg === undefined) {
    return undefined
  }
  const ratio = (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05)
  const required = minimum(group)
  return ratio < required
    ? `${mode} (${ratio.toFixed(2)}:1, minimum ${required}:1)`
    : undefined
}

export const textContrast: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require WCAG AA contrast for literal text with an explicit opaque foreground and background in the Tailwind theme.",
    },
    schema: tokenSchema,
    messages: {
      contrast:
        "Increase the text contrast in {{detail}}. Choose a higher-contrast foreground or background token.",
    },
  },
  createOnce(context) {
    const elements: Array<UiElement> = []
    const visitor = forElements(context, (element) => {
      if (
        !element.opaque &&
        element.from === undefined &&
        element.tag &&
        hasText(element) &&
        eligible(element) &&
        knownClasses(context, element) &&
        element.classes.some(({ base }) => base.startsWith("bg-")) &&
        element.classes.some(({ base }) => base.startsWith("text-"))
      ) {
        elements.push(element)
      }
    })
    return {
      ...visitor,
      before() {
        elements.length = 0
        return (
          context.sourceCode.text.includes("bg-") &&
          context.sourceCode.text.includes("text-")
        )
      },
      "Program:exit"(node) {
        visitor["Program:exit"]?.(node)
        if (!elements.length) {
          return
        }
        const path = themeEntry(context)
        if (path === null) {
          return
        }
        const items = new Map<string, Utility>()
        for (const element of elements) {
          for (const item of element.classes) {
            if (
              /^(?:text|bg)-/u.test(item.base) &&
              item.token.length <= 512 &&
              items.size < 4096
            ) {
              items.set(item.token, item)
            }
          }
        }
        const matches = analyzeTheme(
          context.cwd,
          path,
          [...items.values()].map(({ token, base, variants }) => ({
            token,
            base,
            variants,
            kind: undefined,
          }))
        )
        if (typeof matches === "string") {
          return
        }
        for (const element of elements) {
          for (const group of classBranches(element.classes)) {
            const detail =
              failure(group, matches, "light") ??
              failure(group, matches, "dark")
            if (detail !== undefined) {
              context.report({
                node: element.node,
                messageId: "contrast",
                data: { detail },
              })
              break
            }
          }
        }
      },
    }
  },
})
