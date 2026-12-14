import { ruleTester } from "../../../../test/rule-tester.ts"
import { transformOrigin } from "./transform-origin.ts"

const alias = 'import { Toggle as T } from "effect/ui/kit"; '
const kit = 'import * as Kit from "effect/ui/kit"; '
const options = [
  {
    components: [
      { from: "effect/ui/kit", name: "Toggle", triggerOrigin: true },
    ],
  },
]
const issue = { messageId: "triggerOrigin" }

ruleTester("tsx").run("transform-origin", transformOrigin, {
  valid: [
    '<div popover={false} className="scale-90"/>',
    '<div popover={mode} className="scale-90"/>',
    '<div popover="manual" className="scale-90"/>',
    {
      code: `${alias}function Demo(T){ return <T className="scale-95"/> }`,
      options,
    },
    '<div className="scale-95"/>',
    '<div popover className="scale-100"/>',
    '<div popover className="motion-reduce:scale-95"/>',
    {
      code: `${alias}<T className="origin-[var(--trigger-origin)] scale-95"/>`,
      options,
    },
    {
      code: `${alias}<T className="origin-top data-[state=open]:scale-95"/>`,
      options,
    },
    { code: `${alias}<T className={unknown}/>`, options },
  ],
  invalid: [
    { code: '<div popover className="scale-95"/>', errors: [issue] },
    { code: 'h.div.attr("popover","auto").class("scale-90")', errors: [issue] },
    {
      code: `${alias}<T className="origin-center scale-90"/>`,
      options,
      errors: [issue],
    },
    {
      code: `${kit}Kit.Toggle(h,{}).class("data-[state=open]:zoom-in-95")`,
      options,
      errors: [issue],
    },
  ],
})
