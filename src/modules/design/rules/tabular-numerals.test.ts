import { ruleTester } from "../../../../test/rule-tester.ts"
import { tabularNumerals } from "./tabular-numerals.ts"

const alias = 'import { Toggle as T } from "effect/ui/kit"; '
const kit = 'import * as Kit from "effect/ui/kit"; '
const options = [
  {
    components: [
      { from: "effect/ui/kit", name: "Toggle", tabularNumerals: true },
    ],
  },
]
const issue = { messageId: "tabularNumerals" }

ruleTester("tsx").run("tabular-numerals", tabularNumerals, {
  valid: [
    '<span data-numeric className={c?"tabular-nums":"flex tabular-nums"}/>',
    { code: `${alias}function Demo(T){ return <T/> }`, options },
    "<p>In 2024</p>",
    "<span data-numeric={false}>123</span>",
    "<span data-numeric={maybe}>123</span>",
    '<span data-slot="stat-value" className="tabular-nums">{count}</span>',
    { code: `${alias}<T className="tabular-nums">{value}</T>`, options },
    { code: `${alias}<T className={classes}/>`, options },
  ],
  invalid: [
    {
      code: '<span data-numeric className={c?"tabular-nums":"proportional-nums"}>42</span>',
      errors: [issue],
    },
    {
      code: 'h.span.attr("data-numeric",true).class(c && "tabular-nums")',
      errors: [issue],
    },
    {
      code: "const value = true; <span data-numeric={value}>124</span>",
      errors: [issue],
    },
    { code: "<output data-numeric>123</output>", errors: [issue] },
    { code: '<span data-slot="financial-value">12</span>', errors: [issue] },
    {
      code: 'h.span.attr("data-numeric", true).children("100")',
      errors: [issue],
    },
    {
      code: `${alias}<T className="proportional-nums">{value}</T>`,
      options,
      errors: [issue],
    },
    {
      code: `${kit}Kit.Toggle(h,{}).children("100")`,
      options,
      errors: [issue],
    },
  ],
})
