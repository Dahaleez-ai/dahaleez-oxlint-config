import { ruleTester } from "../../../../test/rule-tester.ts"
import { animationDuration } from "./animation-duration.ts"

const duration = { messageId: "duration" }
const options = [
  {
    components: [{ from: "effect/ui/kit", name: "Toggle", maxDurationMs: 180 }],
  },
]
const alias = 'import { Toggle as T } from "effect/ui/kit"; '

ruleTester("tsx").run("animation-duration", animationDuration, {
  valid: [
    '<button className="transition duration-300 motion-reduce:duration-0" />',
    'h.button.class("duration-[.3s] duration-[var(--speed)]")',
    '<div className="motion-safe:animate-spin duration-1000" />',
    '<div className="animate-[fade_2s_ease] duration-500" />',
    'const h = local; h.button.class("duration-600")',
    'const note = "duration-301"',
    {
      code: '<button className="duration-400"/>',
      options: [{ maxDurationMs: 400 }],
    },
    {
      code: `${alias}function Demo(T) {return <T className="duration-200"/>}`,
      options,
    },
    {
      code: `${
        alias
      }const panelClasses = "duration-500"; <T className={panelClasses}/>`,
      options: [
        {
          components: [
            { from: "effect/ui/kit", name: "Toggle", maxDurationMs: 500 },
          ],
        },
      ],
    },
  ],
  invalid: [
    {
      code: '<div className={loading ? "motion-safe:animate-spin" : "duration-400"}/>',
      errors: [duration],
    },
    {
      code: '<button className="duration-301" />',
      errors: [{ ...duration, data: { token: "duration-301", limit: 300 } }],
    },
    {
      code: '<button className="motion-safe:duration-[.301s] motion-reduce:duration-0"/>',
      errors: [duration],
    },
    {
      code: 'h.button.class("md:duration-[401ms]!")',
      options: [{ maxDurationMs: 400 }],
      errors: [duration],
    },
    {
      code: `${alias}T(h,{}).class("transition duration-200")`,
      options,
      errors: [{ ...duration, data: { token: "duration-200", limit: 180 } }],
    },
    {
      code: `${
        alias
      }const actionStyles = "duration-500"; <><T className={actionStyles}/><button className={actionStyles}/></>`,
      options,
      errors: [{ ...duration, data: { token: "duration-500", limit: 180 } }],
    },
    {
      code: 'const panelStyles = {open:"[transition-duration:1s]"}',
      errors: [duration],
    },
    {
      code: '<button className="animate-spin transition-opacity duration-500"/>',
      errors: [duration],
    },
  ],
})
