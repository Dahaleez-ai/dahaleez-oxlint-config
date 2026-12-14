import { ruleTester } from "../../../../test/rule-tester.ts"
import { preferTemporal } from "./prefer-temporal.ts"

ruleTester().run("prefer-temporal", preferTemporal, {
  valid: [
    'import { Date } from "./calendar"; const x: Date = new Date(2026,0,1); Date.parse(s)',
    "class Date {}; const x:Date = new Date()",
    'type Date = string; const x:Date = "today"',
    "function f(Date) { return Date.UTC(1) || Date() }",
    "const Date=local; new Date(input); foo.Date.parse(s)",
    "const a=Date.now(); new Date(instant.epochMilliseconds); new Date(Temporal.Now.instant().epochMilliseconds)",
    'const x: Temporal.PlainDate = Temporal.PlainDate.from("2026-01-01")',
  ],
  invalid: [
    ...[
      ["value instanceof Date", "instance"],
      ["value instanceof globalThis.Date", "instance"],
      ["new Date()", "now"],
      ["Date()", "string"],
      ["new Date('2026-05-01')", "calendar"],
      ["new Date('2026-05-01T10:00')", "local"],
      ["new Date('2026-05-01T10:00Z')", "instant"],
      ["new Date(0)", "milliseconds"],
      ["new Date(2026,0,2)", "fields"],
      ["new Date(value)", "input"],
      ["Date['parse'](input)", "parse"],
      ["globalThis.Date.UTC(2026,0,1)", "utc"],
      ["new globalThis.Date()", "now"],
      ["const x: ReadonlyArray<Date> = []", "type"],
      ["type D=globalThis.Date", "type"],
    ].map(([code = "", messageId = ""]) => ({ code, errors: [{ messageId }] })),
    {
      code: "Date.now()",
      options: [{ allowDateNow: false }],
      errors: [{ messageId: "clock" }],
    },
    {
      code: 'import { Clock } from "effect"; new Date(input)',
      errors: [{ messageId: "input" }],
    },
    {
      code: 'import { Clock } from "effect"; new Date()',
      errors: [{ messageId: "now" }],
    },
  ],
})
