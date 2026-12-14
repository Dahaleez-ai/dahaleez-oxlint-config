import { ruleTester } from "../../../../test/rule-tester.ts"
import { preferTemporalOverLibraries } from "./prefer-temporal-over-libraries.ts"

const errors = [{ messageId: "library" }]
ruleTester().run(
  "prefer-temporal-over-libraries",
  preferTemporalOverLibraries,
  {
    valid: [
      'import type {Locale} from "date-fns"; import {type Locale as L} from "date-fns"; export type {Locale} from "date-fns"',
      'export type * from "moment"; export {type Interval} from "luxon"',
      'import { Temporal } from "@js-temporal/polyfill"; import {DateTime} from "effect"',
      'function load(require){require("moment")}; import(name); import "momentum"; import "./date-fns"',
      {
        code: 'import "moment/locale/ar"; import "date-fns"',
        options: [{ allow: ["moment", "date-fns"] }],
      },
      { code: 'import "moment"', options: [{ libraries: ["alternate"] }] },
    ],
    invalid: [
      ...[
        'import {format} from "date-fns"',
        'import dayjs from "dayjs"',
        'import "dayjs/plugin/utc"',
        'import "@date-fns/tz"',
        'import "@date-fns/tz/x"',
        'import { type T, parse } from "date-fns"',
        'export * from "moment-timezone"',
        'export { DateTime } from "luxon"',
        'import("date-fns-tz")',
        'require("spacetime")',
        'import time = require("timeago.js")',
      ].map((code) => ({ code, errors })),
      {
        code: 'import "@team/date/base"',
        options: [{ libraries: ["@team/*"] }],
        errors,
      },
    ],
  }
)
