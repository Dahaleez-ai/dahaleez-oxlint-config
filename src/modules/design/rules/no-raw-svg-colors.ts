import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { stringListOption } from "../../../lib/options.ts"
import { rawPaint } from "../internal/paint.ts"
import {
  forPresentation,
  presentationValues,
} from "../internal/presentation.ts"
import { analyzeTheme, themeEntry } from "../internal/theme-utilities.ts"

interface Paint {
  readonly node: ESTree.Node
  readonly attribute: string
  readonly color: string
  readonly token: string
}

const SVG =
  /^(?:svg|g|path|circle|ellipse|line|polyline|polygon|rect|text|svgText|tspan|textPath|defs|use|symbol|clipPath|mask|pattern|marker|linearGradient|radialGradient|stop|filter|fe[A-Z]\w+|image|foreignObject|switch|view|animate\w*|set|solidColor)$/u
const PAINT =
  /^(?:fill|stroke|(?:stop|flood|lighting|solid)(?:Color|-color)|viewport(?:Fill|-fill))$/u

export const noRawSvgColors: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Use currentColor or semantic color variables for SVG paint attributes.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          theme: {
            anyOf: [{ type: "string", minLength: 1 }, { enum: [false] }],
          },
          allowColors: { type: "array", items: { type: "string" } },
        },
      },
    ],
    messages: {
      nearby:
        "Replace `{{color}}` in `{{attribute}}` with currentColor or a theme utility such as `{{replacement}}`.",
      color:
        "Replace `{{color}}` in `{{attribute}}` with currentColor or a semantic color variable.",
    },
  },
  createOnce(context) {
    const paints: Array<Paint> = []
    const seen = new Set<ESTree.Node>()
    let colors: ReadonlySet<string> = new Set()
    return {
      ...forPresentation(context, (tag, attribute, input) => {
        if (tag !== undefined && !SVG.test(tag)) {
          return
        }
        if (
          !PAINT.test(attribute) &&
          !(attribute === "color" && tag !== undefined)
        ) {
          return
        }
        for (const node of presentationValues(context, input, seen)) {
          const color = rawPaint(context, node, colors)
          if (color !== undefined) {
            paints.push({
              node,
              color,
              attribute,
              token: `${attribute}-[${color.replaceAll(/\s+/gu, "_")}]`,
            })
          }
        }
      }),
      "Program:exit"() {
        if (paints.length === 0) {
          return
        }
        const path = themeEntry(context)
        const candidates = paints
          .filter(
            ({ attribute }) => attribute === "stroke" || attribute === "fill"
          )
          .slice(0, 512)
        const result =
          path === null || candidates.length === 0
            ? undefined
            : analyzeTheme(
                context.cwd,
                path,
                candidates.map(({ token }) => ({
                  token,
                  base: token,
                  variants: "",
                  kind: "color",
                }))
              )
        for (const { node, attribute, color, token } of paints) {
          const replacement =
            typeof result === "string"
              ? undefined
              : result?.get(token)?.suggestion
          context.report(
            replacement === undefined
              ? { node, messageId: "color", data: { attribute, color } }
              : {
                  node,
                  messageId: "nearby",
                  data: { attribute, color, replacement },
                }
          )
        }
        paints.length = 0
      },
      before() {
        paints.length = 0
        seen.clear()
        colors = new Set(stringListOption(context, "allowColors"))
        return /fill|stroke|color/iu.test(context.sourceCode.text)
      },
    }
  },
})
