import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireWrapGap } from "./require-wrap-gap.ts"

const gap = { messageId: "gap" }
ruleTester("tsx").run("require-wrap-gap", requireWrapGap, {
  valid: [
    '<div className={wrap ? "flex flex-wrap" : "grid justify-between"}/>',
    '<div className="flex flex-wrap justify-between gap-4"/>',
    'h.div.class("inline-flex flex-wrap gap-x-2 justify-between")',
    'const h = local; h.div.class("flex flex-wrap justify-between")',
    'h.div.class("flex flex-nowrap justify-between")',
    'import {cn as join} from "./utils"; h.div.class(join("flex flex-wrap justify-between","gap-2"))',
    {
      code: '<div className="flex flex-wrap justify-between"/>',
      options: [{ consistentGap: false }],
    },
  ],
  invalid: [
    {
      code: '<div className="flex flex-wrap justify-between md:gap-4"/>',
      errors: [gap],
    },
    {
      code: 'h.div.class("flex","md:flex-wrap-reverse md:justify-between")',
      errors: [gap],
    },
  ],
})
