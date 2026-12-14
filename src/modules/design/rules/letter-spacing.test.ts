import { ruleTester } from "../../../../test/rule-tester.ts"
import { letterSpacing } from "./letter-spacing.ts"

const alias = 'import { Toggle as T } from "effect/ui/kit"; '
const kit = 'import * as Kit from "effect/ui/kit"; '
const options = [
  {
    components: [
      {
        from: "effect/ui/kit",
        name: "Toggle",
        tracking: {
          latin: ["tracking-tight", "tracking-wide"],
          arabic: ["tracking-normal"],
        },
      },
    ],
  },
]
const issue = { messageId: "tracking" }

ruleTester("tsx").run("letter-spacing", letterSpacing, {
  valid: [
    {
      code: `${
        alias
      }function Demo(T){ return <T className="tracking-wide">مرحبا</T> }`,
      options,
    },
    '<p className="tracking-tight">مرحبا</p>',
    { code: `${alias}<T className="tracking-wide">Hi</T>`, options },
    { code: `${alias}<T className="tracking-normal">أهلا</T>`, options },
    { code: `${alias}<T className="tracking-tight">Hi أهلا</T>`, options },
    { code: `${alias}<T className="tracking-widest">{unknown}</T>`, options },
    {
      code: `${alias}<T className="tracking-widest" dir="rtl">{unknown}</T>`,
      options,
    },
  ],
  invalid: [
    {
      code: `${alias}<T className="tracking-wide">مرحبا</T>`,
      options,
      errors: [issue],
    },
    {
      code: `${alias}<T className="tracking-widest">Hi</T>`,
      options,
      errors: [issue],
    },
    {
      code: `${
        alias
      }const lang="ar-SA"; <T lang={lang} className="tracking-tight">{text}</T>`,
      options,
      errors: [issue],
    },
    {
      code: `${kit}Kit.Toggle(h,{}).class("tracking-wide").children("مرحبا")`,
      options,
      errors: [issue],
    },
  ],
})
