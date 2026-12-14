import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import { keyName } from "../../../lib/ast.ts"
import { stringListOption } from "../../../lib/options.ts"
import { resolveConst } from "../../effect/internal/bindings.ts"
import { mayImportClasses } from "../../tailwind/internal/class-values.ts"
import { contractValues } from "../internal/contract-values.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"
import { importedVariables } from "../internal/imported-variables.ts"

const mayDefine = (
  context: Context,
  element: UiElement,
  name: string,
  variants: string
): boolean => {
  for (
    let current: UiElement | undefined = element;
    current !== undefined;
    current = current.parent
  ) {
    if (current.opaque || current.from !== undefined || current.tag === "") {
      return true
    }
    const classes = current.props.get("className") ?? current.props.get("class")
    if (
      classes !== undefined &&
      contractValues(context, classes, "class").opaque
    ) {
      return true
    }
    if (
      current.classes.some(
        (item) =>
          (item.variants === "" || item.variants === variants) &&
          item.base.startsWith(`[${name}:`)
      )
    ) {
      return true
    }
    const style = current.props.get("style")
    if (style !== undefined) {
      const value = resolveConst(context, style)
      if (
        value.type !== "ObjectExpression" ||
        value.properties.some((part) => {
          if (part.type === "SpreadElement") {
            return true
          }
          const key = keyName(part.key, part.computed)
          return key === undefined || key === name
        })
      ) {
        return true
      }
    }
  }
  return false
}

export const requireVariableFallback: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Provide a fallback for variables missing from a known CSS variable inventory.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          defined: { type: "array", items: { type: "string" } },
          host: { type: "array", items: { type: "string" } },
        },
      },
    ],
    messages: {
      variable: "Declare `{{name}}` or add a fallback in `var({{name}}, …)`.",
    },
  },
  createOnce(context) {
    const seen = new Map<ESTree.Node, Set<string>>()
    let defined: ReadonlySet<string> | undefined
    const visitor = forElements(context, (element) => {
      if (defined === undefined) {
        return
      }
      for (const { base, node, variants } of element.classes) {
        if (!base.includes("var(") || base.includes("url(")) {
          continue
        }
        const value = base.replaceAll(
          /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gu,
          ""
        )
        for (const [, name] of value.matchAll(/(?:\b|_)var\((--[\w-]+)\)/gu)) {
          if (
            name === undefined ||
            defined.has(name) ||
            seen.get(node)?.has(name) === true ||
            mayDefine(context, element, name, variants)
          ) {
            continue
          }
          const names = seen.get(node) ?? new Set<string>()
          names.add(name)
          seen.set(node, names)
          context.report({ node, messageId: "variable", data: { name } })
        }
      }
    })
    return {
      ...visitor,
      before() {
        seen.clear()
        if (!(
          context.sourceCode.text.includes("var(") || mayImportClasses(context)
        )) {
          return false
        }
        const configured = stringListOption(context, "defined")
        const imported = importedVariables(context)
        if (
          imported === "incomplete" ||
          (configured === undefined && imported === "absent")
        ) {
          return false
        }
        defined = new Set([
          ...(configured ?? []),
          ...(stringListOption(context, "host") ?? []),
          ...(imported === "absent" ? [] : imported),
        ])
        return visitor.before?.() !== false
      },
    }
  },
})
