import { ruleTester } from "../../../../test/rule-tester.ts"
import { interruptibleAnimation } from "./interruptible-animation.ts"

const alias = 'import { Toggle as T } from "effect/ui/kit"; '
const kit = 'import * as Kit from "effect/ui/kit"; '
const options = [
  {
    components: [
      { from: "effect/ui/kit", name: "Toggle", interruptible: true },
    ],
  },
]
const issue = { messageId: "interruptible" }

ruleTester("tsx").run("interruptible-animation", interruptibleAnimation, {
  valid: [
    {
      code: `${
        alias
      }function Demo(T){ return <T className="motion-safe:animate-in"/> }`,
      options,
    },
    '<div className="animate-spin"/>',
    {
      code: `${alias}<T className="animate-none transition-opacity"/>`,
      options,
    },
    { code: `${alias}<T className={unknown}/>`, options },
    { code: `${alias}<T className="duration-200"/>`, options },
  ],
  invalid: [
    {
      code: `${alias}<T className="motion-safe:animate-in"/>`,
      options,
      errors: [issue],
    },
    {
      code: `${
        kit
      }Kit.Toggle(h,{}).class("animate-[fade_150ms] motion-reduce:animate-none")`,
      options,
      errors: [issue],
    },
    {
      code: `${alias}<T className="[animation:enter_0.2s_ease]"/>`,
      options,
      errors: [issue],
    },
  ],
})
