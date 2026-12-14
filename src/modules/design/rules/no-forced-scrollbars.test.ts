import { ruleTester } from "../../../../test/rule-tester.ts"
import { noForcedScrollbars } from "./no-forced-scrollbars.ts"

const scroll = { messageId: "scroll" }
ruleTester("tsx").run("no-forced-scrollbars", noForcedScrollbars, {
  valid: [
    '<main className="overflow-auto overflow-x-auto" />',
    'const h = local; h.div.class("overflow-scroll")',
    "h.div.class(value)",
    'import * as Kit from "effect/ui/kit"; Kit.Toggle(h, {}).class("overflow-y-auto")',
  ],
  invalid: [
    { code: 'h.div.class("[overflow-y:scroll]")', errors: [scroll] },
    {
      code: '<main className="md:!overflow-x-scroll" />',
      errors: [
        {
          ...scroll,
          column: 16,
          data: {
            token: "md:!overflow-x-scroll",
            replacement: "md:!overflow-x-auto",
          },
        },
      ],
    },
    {
      code: 'const value = "overflow-scroll"; h.div.class(value)',
      errors: [scroll],
    },
    {
      code: 'import { Toggle as T } from "effect/ui/kit"; T(h,{}).class("overflow-y-scroll")',
      errors: [scroll],
    },
  ],
})
