import { ruleTester } from "../../../../test/rule-tester.ts"
import { pointerCursor } from "./pointer-cursor.ts"

const alias = 'import { Toggle as T } from "effect/ui/kit"; '
const kit = 'import * as Kit from "effect/ui/kit"; '
const options = [
  {
    components: [{ from: "effect/ui/kit", name: "Toggle", cursor: "pointer" }],
  },
]
const issue = { messageId: "cursor" }

ruleTester("tsx").run("pointer-cursor", pointerCursor, {
  valid: [
    { code: `${alias}function Demo(T){ return <T/> }`, options },
    "<button/>",
    '<button className="cursor-default"/>',
    '<button disabled className="cursor-not-allowed"/>',
    '<button aria-disabled="true" className="cursor-not-allowed"/>',
    '<button className="disabled:cursor-not-allowed"/>',
    {
      code: `${alias}<T className="cursor-pointer disabled:cursor-not-allowed"/>`,
      options,
    },
    { code: `${alias}<T disabled={busy} className="cursor-wait"/>`, options },
    { code: `${alias}<T className={style}/>`, options },
    { code: `${alias}<T {...props}/>`, options },
  ],
  invalid: [
    {
      code: '<button className="cursor-not-allowed"/>',
      errors: [{ messageId: "blocked" }],
    },
    {
      code: 'h.button.class("cursor-not-allowed")',
      errors: [{ messageId: "blocked" }],
    },
    {
      code: `${alias}<T className="cursor-default"/>`,
      options,
      errors: [issue],
    },
    { code: `${kit}Kit.Toggle(h,{})`, options, errors: [issue] },
  ],
})
