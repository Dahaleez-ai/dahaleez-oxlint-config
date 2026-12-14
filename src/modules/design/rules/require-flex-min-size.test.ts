import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireFlexMinSize } from "./require-flex-min-size.ts"

const minimum = { messageId: "minimum" }
ruleTester("tsx").run("require-flex-min-size", requireFlexMinSize, {
  valid: [
    '<div className="flex md:grid"><span className="md:truncate"/></div>',
    '<div className="flex"><p className="min-w-0 truncate"/></div>',
    'h.div.class("flex flex-col").children(h.p.class("line-clamp-2 min-h-0"))',
    'const h=local; h.div.class("flex").children(h.p.class("truncate"))',
    '<div className={display}><p className="truncate"/></div>',
    '<div className="grid"><p className="truncate"/></div>',
    '<div className="flex"><p className="absolute truncate"/></div>',
    'import {Label as L} from "ui"; <div className="flex"><L className="truncate"/></div>',
  ],
  invalid: [
    {
      code: '<div className="flex"><p className="truncate min-h-0"/></div>',
      errors: [{ ...minimum, data: { minimum: "min-w-0" } }],
    },
    {
      code: 'h.div.class("inline-flex flex-col-reverse").children(h.p.class("line-clamp-2 min-w-0"))',
      errors: [{ ...minimum, data: { minimum: "min-h-0" } }],
    },
    {
      code: '<div className="md:flex"><p className="md:truncate"/></div>',
      errors: [minimum],
    },
  ],
})
