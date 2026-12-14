import { matchesGlob } from "node:path"

import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { staticString } from "../../../lib/ast.ts"
import { stringListOption } from "../../../lib/options.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"

const defaults = [
  "moment",
  "moment-timezone",
  "dayjs",
  "date-fns",
  "date-fns-tz",
  "@date-fns/*",
  "luxon",
  "spacetime",
  "timeago.js",
]
const strings = {
  type: "array",
  items: { type: "string", minLength: 1 },
} as const

const matches = (source: string, names: ReadonlyArray<string>): boolean =>
  names.some(
    (name) =>
      source === name ||
      source.startsWith(`${name}/`) ||
      (name.includes("*") &&
        (matchesGlob(source, name) || matchesGlob(source, `${name}/**`)))
  )

export const preferTemporalOverLibraries: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Prefer Temporal over runtime imports of date and time libraries.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: { allow: strings, libraries: strings },
      },
    ],
    messages: {
      library:
        "Replace `{{source}}` with Temporal for calendar arithmetic and time zones, or Intl.DateTimeFormat for localized formatting.",
    },
  },
  createOnce(context) {
    let libraries: ReadonlyArray<string> = defaults
    let allow: ReadonlyArray<string> = []
    const check = (node: ESTree.Node): void => {
      const source = staticString(node)
      if (
        source !== undefined &&
        matches(source, libraries) &&
        !matches(source, allow)
      ) {
        context.report({ node, messageId: "library", data: { source } })
      }
    }
    return {
      before() {
        libraries = stringListOption(context, "libraries") ?? defaults
        allow = stringListOption(context, "allow") ?? []
        return libraries.length > 0
      },
      ImportDeclaration(node) {
        if (
          node.importKind !== "type" &&
          (node.specifiers.length === 0 ||
            node.specifiers.some(
              (spec) =>
                spec.type !== "ImportSpecifier" || spec.importKind !== "type"
            ))
        ) {
          check(node.source)
        }
      },
      ExportNamedDeclaration(node) {
        if (
          node.source &&
          node.exportKind !== "type" &&
          (node.specifiers.length === 0 ||
            node.specifiers.some((spec) => spec.exportKind !== "type"))
        ) {
          check(node.source)
        }
      },
      ExportAllDeclaration(node) {
        if (node.exportKind !== "type") {
          check(node.source)
        }
      },
      ImportExpression(node) {
        check(node.source)
      },
      TSImportEqualsDeclaration(node) {
        if (
          node.importKind !== "type" &&
          node.moduleReference.type === "TSExternalModuleReference"
        ) {
          check(node.moduleReference.expression)
        }
      },
      CallExpression(node) {
        const [source] = node.arguments
        if (source && isGlobalNamed(context, node.callee, "require")) {
          check(source)
        }
      },
    }
  },
})
