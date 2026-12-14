import { ruleTester } from "../../../../test/rule-tester.ts"
import { minHitArea } from "./min-hit-area.ts"

const alias = 'import { Toggle as T } from "effect/ui/kit"; '
const kit = 'import * as Kit from "effect/ui/kit"; '
const options = [
  { components: [{ from: "effect/ui/kit", name: "Toggle", minHitAreaPx: 44 }] },
]
const issue = { messageId: "minHitAreaPx" }

ruleTester("tsx").run("min-hit-area", minHitArea, {
  valid: [
    '<button className="size-[22px] before:-inset-px"/>',
    {
      code: `${alias}function Demo(T){ return <T className="size-8"/> }`,
      options,
    },
    '<button className="size-6"/>',
    '<a className="size-4"/>',
    '<button className="size-[24px] md:size-4"/>',
    '<button className="size-4 min-w-6 min-h-6"/>',
    '<button className="size-4 after:absolute after:-inset-2"/>',
    '<button className="size-4" disabled/>',
    '<button className="size-4" {...props}/>',
    '<button className="size-[var(--control)]"/>',
    '<span className="size-4"/>',
    'const h = local; h.button.class("size-4")',
    { code: `${alias}<T className="size-11"/>`, options },
  ],
  invalid: [
    { code: '<button className="size-4 before:-inset-px"/>', errors: [issue] },
    { code: 'h.button.class("size-4 min-w-fit min-h-fit")', errors: [issue] },
    {
      code: '<button className="size-4 min-w-auto min-h-auto"/>',
      errors: [issue],
    },
    { code: '<button className="size-3 after:-inset-1"/>', errors: [issue] },
    { code: '<button className="size-4 before:-inset-x-2"/>', errors: [issue] },
    {
      code: '<button className="size-4 after:-inset-2 after:pointer-events-none"/>',
      errors: [issue],
    },
    { code: '<button className="size-5"/>', errors: [issue] },
    { code: '<button className="w-[23px] h-4"/>', errors: [issue] },
    { code: '<a href="/" className="h-[1.25rem]"/>', errors: [issue] },
    { code: 'h.button.class("size-4")', errors: [issue] },
    {
      code: '<div role="button" className="size-4 min-w-6"/>',
      errors: [issue],
    },
    { code: `${alias}<T className="size-9"/>`, options, errors: [issue] },
    {
      code: `${kit}Kit.Toggle(h,{}).class("size-10")`,
      options,
      errors: [issue],
    },
  ],
})
