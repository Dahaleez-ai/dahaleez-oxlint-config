import { ruleTester } from "../../../../test/rule-tester.ts"
import { textSwap } from "./text-swap.ts"

const alias = 'import { Toggle as T } from "effect/ui/kit"; '
const kit = 'import * as Kit from "effect/ui/kit"; '
const options = [
  { components: [{ from: "effect/ui/kit", name: "Toggle", textSwap: true }] },
]
const issue = { messageId: "textSwap" }

ruleTester("tsx").run("text-swap", textSwap, {
  valid: [
    {
      code: `${alias}function Demo(T){ return <T>{on ? "Save" : "Saving"}</T> }`,
      options,
    },
    '<button>{on ? "Save" : "Saving"}</button>',
    {
      code: `${alias}<T className="w-32">{on ? "Save" : "Saving"}</T>`,
      options,
    },
    {
      code: `${alias}<T className="min-w-[8rem]">{on ? "Save" : "Saving"}</T>`,
      options,
    },
    {
      code: `${
        alias
      }<T className="motion-safe:transition">{on ? "Save" : "Saving"}</T>`,
      options,
    },
    { code: `${alias}<T>{on ? unknown : "Save"}</T>`, options },
    { code: `${alias}<T>{on ? "Save" : "Save"}</T>`, options },
    { code: `${alias}<T {...props}>{on ? "Save" : "Saving"}</T>`, options },
  ],
  invalid: [
    {
      code: `${alias}<T>{on ? "Save" : "Saving…"}</T>`,
      options,
      errors: [issue],
    },
    {
      code: `${alias}const busy = "Working"; <T label={pending ? busy : "Save"} />`,
      options,
      errors: [issue],
    },
    {
      code: `${kit}Kit.Toggle(h,{}).class("min-w-0").children(on ? "Go" : "Stop")`,
      options,
      errors: [issue],
    },
  ],
})
