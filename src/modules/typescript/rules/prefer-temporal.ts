import { defineRule } from "@oxlint/plugins"
import type { ESTree, Rule } from "@oxlint/plugins"

import { memberName, staticString, unwrapChain } from "../../../lib/ast.ts"
import {
  builtinDate,
  effectClockPrograms,
  temporalPrograms,
} from "../../../lib/date-checks.ts"
import { isGlobalNamed } from "../../../lib/scope.ts"

const argumentKind = (input: ESTree.Node): string | undefined => {
  const node = unwrapChain(input)
  if (
    node.type === "MemberExpression" &&
    memberName(node) === "epochMilliseconds"
  ) {
    return undefined
  }
  if (node.type === "Literal" && typeof node.value === "number") {
    return "milliseconds"
  }
  const text = staticString(node)
  if (text !== undefined) {
    if (/^\d{4}-\d\d-\d\d$/u.test(text)) {
      return "calendar"
    }
    if (/^\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?$/u.test(text)) {
      return "local"
    }
    if (/(?:Z|[+-]\d\d:?\d\d)$/iu.test(text)) {
      return "instant"
    }
  }
  return "input"
}

export const preferTemporal: Rule = defineRule({
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Prefer Temporal for native Date construction, parsing, calendar arithmetic and type annotations.",
    },
    schema: [
      {
        type: "object",
        additionalProperties: false,
        properties: {
          allowDateNow: { type: "boolean" },
        },
      },
    ],
    messages: {
      instance:
        "Use a date type guard and migrate to the appropriate Temporal type. Native Date checks can fail across realms.",
      now: "Choose Temporal.Now.instant() for the current moment or Temporal.Now.plainDateISO() for the local calendar date.",
      string:
        "Use Temporal.Now.zonedDateTimeISO().toString() for a current time string. Date() ignores its arguments.",
      calendar:
        "Use Temporal.PlainDate.from(value) for a calendar date. Date interprets this string as UTC midnight, which can display as the preceding day.",
      local:
        "Use Temporal.PlainDateTime.from(value) for local time or supply a time zone explicitly. Date assumes the host time zone.",
      instant:
        "Use Temporal.Instant.from(value) for a timestamp with an offset.",
      fields:
        "Date counts months from zero. Use Temporal.PlainDate.from({ year, month, day }) with a one-based month, or PlainDateTime for a time of day.",
      milliseconds:
        "Use Temporal.Instant.fromEpochMilliseconds(value) for an epoch timestamp.",
      input:
        "Choose Temporal.Instant.fromEpochMilliseconds for milliseconds, Instant.from for offset timestamps or PlainDate.from for calendar dates.",
      utc: "Use Temporal.ZonedDateTime.from with timeZone set to UTC and a one-based month. Read epochMilliseconds if a number is required.",
      parse:
        "Date.parse depends on the input format. Use Temporal.Instant.from(value).epochMilliseconds for an offset timestamp or PlainDate.from for a date.",
      clock:
        "Use Temporal.Now.instant().epochMilliseconds for the current epoch time.",
      type: "Model the value as Temporal.Instant, Temporal.ZonedDateTime, Temporal.PlainDate or Temporal.PlainDateTime according to its meaning.",
    },
  },
  createOnce(context) {
    let allowNow = true
    const delegated = (callee: ESTree.Node): boolean =>
      effectClockPrograms.has(context.sourceCode.ast) &&
      callee.type === "Identifier" &&
      callee.name === "Date"
    return {
      before() {
        const [options] = context.options
        const policy =
          options !== null &&
          typeof options === "object" &&
          !Array.isArray(options)
            ? options
            : undefined
        allowNow = policy?.["allowDateNow"] !== false
        return context.sourceCode.text.includes("Date")
      },
      Program(node) {
        temporalPrograms.add(node)
      },
      BinaryExpression(node) {
        if (
          node.operator === "instanceof" &&
          builtinDate(context, node.right)
        ) {
          context.report({ node, messageId: "instance" })
        }
      },
      NewExpression(node) {
        if (!builtinDate(context, node.callee)) {
          return
        }
        const [first] = node.arguments
        if (first === undefined) {
          if (!delegated(node.callee)) {
            context.report({ node, messageId: "now" })
          }
          return
        }
        const messageId =
          node.arguments.length > 1 ? "fields" : argumentKind(first)
        if (messageId !== undefined) {
          context.report({ node, messageId })
        }
      },
      CallExpression(node) {
        const callee = unwrapChain(node.callee)
        if (builtinDate(context, callee) && !delegated(node.callee)) {
          context.report({ node, messageId: "string" })
        }
        if (
          callee.type !== "MemberExpression" ||
          !builtinDate(context, callee.object)
        ) {
          return
        }
        const method = memberName(callee)
        if (method === "parse" || method === "UTC") {
          context.report({
            node,
            messageId: method === "parse" ? "parse" : "utc",
          })
        } else if (method === "now" && !allowNow && !delegated(callee.object)) {
          context.report({ node, messageId: "clock" })
        }
      },
      TSTypeReference(node) {
        const name = node.typeName
        if (
          isGlobalNamed(context, name, "Date") ||
          (name.type === "TSQualifiedName" &&
            name.right.name === "Date" &&
            isGlobalNamed(context, name.left, "globalThis"))
        ) {
          context.report({ node, messageId: "type" })
        }
      },
    }
  },
})
