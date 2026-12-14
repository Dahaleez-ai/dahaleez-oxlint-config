import { ruleTester } from "../../../../test/rule-tester.ts"
import { preferMinSize } from "./prefer-min-size.ts"

const minimum = { messageId: "minimum" }
ruleTester("tsx").run("prefer-min-size", preferMinSize, {
  valid: [
    '<p className="min-h-12">Hello</p>',
    'h.div.class("size-10 rounded-full").children("AB")',
    'const h=local; h.p.class("h-12").children("Hello")',
    '<p className="h-10 line-clamp-2">Description</p>',
    '<p className="w-32">Description</p>',
    '<p className="h-10">{children}</p>',
    'import { Icon as I } from "ui"; <I className="h-12">Home</I>',
  ],
  invalid: [
    { code: '<p className="h-12">Description</p>', errors: [minimum] },
    {
      code: 'h.div.class("grow w-[160px]").children("Description")',
      errors: [minimum],
    },
    {
      code: 'const title="Guide"; h.h2.class("h-10").children(title)',
      errors: [minimum],
    },
  ],
})
