import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import { propertyNamed, staticString } from "../../../lib/ast.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { propText } from "../internal/composition.ts"
import { interactionLimit } from "../internal/interaction.ts"
import { forLayout, pixels } from "../internal/layout-elements.ts"

const FONT_SIZES: ReadonlyMap<string, number> = new Map([
  ["xs", 12],
  ["sm", 14],
  ["base", 16],
  ["lg", 18],
  ["xl", 20],
  ["2xl", 24],
  ["3xl", 30],
  ["4xl", 36],
  ["5xl", 48],
  ["6xl", 60],
  ["7xl", 72],
  ["8xl", 96],
  ["9xl", 128],
])

const fontSize = (base: string): number | undefined => {
  const property = /^\[font-size:(.+)\]$/u.exec(base)?.[1]
  if (property !== undefined) {
    return pixels(property)
  }
  const value = /^text-([^/]+)(?:\/.+)?$/u.exec(base)?.[1]
  if (value === undefined) {
    return undefined
  }
  const length = /^\[(?:length:)?(.+)\]$/u.exec(value)?.[1]
  return length === undefined ? FONT_SIZES.get(value) : pixels(length)
}

/** Null means no font declaration, undefined means the size is unknown. */
const inlineFontSize = (
  context: Context,
  style: ESTree.Node
): { readonly node: ESTree.Node; readonly px: number } | undefined | null => {
  const object = resolveConst(context, style)
  if (
    object.type !== "ObjectExpression" ||
    object.properties.some(
      (part) => part.type === "SpreadElement" || part.computed
    )
  ) {
    return undefined
  }
  const size =
    propertyNamed(object, "fontSize") ?? propertyNamed(object, "font-size")
  if (size === undefined) {
    return propertyNamed(object, "font") === undefined ? null : undefined
  }
  const node = resolveConst(context, size.value)
  const px =
    node.type === "Literal" && typeof node.value === "number"
      ? node.value
      : pixels(staticString(node) ?? "")
  return px === undefined ? undefined : { node, px }
}

export const inputFontSize: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a minimum mobile font size on text inputs and textareas to avoid automatic zoom.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          minPx: { type: "number", minimum: 0, exclusiveMinimum: true },
        },
      },
    ],
    messages: {
      size: "Use at least {{minPx}}px on mobile text fields. Reserve smaller text for larger breakpoints.",
    },
  },
  createOnce(context) {
    return forLayout(context, (element) => {
      if (!["input", "textarea"].includes(element.tag)) {
        return undefined
      }
      if (
        element.tag === "input" &&
        element.props.has("type") &&
        !/^(?:text|search|email|tel|url|password|number)$/iu.test(
          propText(context, element, "type") ?? ""
        )
      ) {
        return undefined
      }
      const minPx = interactionLimit(context, "minPx", 16)
      const style = element.props.get("style")
      if (style !== undefined) {
        const size = inlineFontSize(context, style)
        if (size !== null) {
          if (size === undefined || size.px >= minPx) {
            return undefined
          }
          return {
            node: size.node,
            messageId: "size",
            data: { minPx },
          }
        }
      }
      const mobile = /^max-(?:sm|md|lg|xl|2xl):$/u
      const override = element.classes.some(
        (item) =>
          mobile.test(item.variants) && fontSize(item.base) !== undefined
      )
      for (const { node, base, variants } of element.classes) {
        if (variants === "" ? override : !mobile.test(variants)) {
          continue
        }
        const px = fontSize(base)
        if (px !== undefined && px < minPx) {
          return { node, messageId: "size", data: { minPx } }
        }
      }
      return undefined
    })
  },
})
