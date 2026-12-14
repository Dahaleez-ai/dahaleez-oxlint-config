import { ruleTester } from "../../../../test/rule-tester.ts"
import { concentricRadius } from "./concentric-radius.ts"

const radius = { messageId: "radius" }
ruleTester("tsx").run("concentric-radius", concentricRadius, {
  valid: [
    '<div className="rounded-xl p-4"><button type="button" className="rounded-md px-3 py-2">Submit</button></div>',
    'h.div.class("rounded-xl p-4").children(h.input.class("rounded-md"))',
    '<div className="rounded-[16px] p-[4px]"><div className="rounded-[12px]"/></div>',
    'h.div.class("rounded-xl p-1").children(h.div.class("rounded-lg"))',
    'const h=local; h.div.class("rounded-xl p-1").children(h.div.class("rounded-xl"))',
    '<div className="rounded-[var(--radius)] p-1"><div className="rounded-xl"/></div>',
    '<div className="rounded-xl px-1 py-2"><div className="rounded-xl"/></div>',
    '<div className="rounded-xl p-2"><div className="rounded-xl"/><div/></div>',
    'import {Pane as P} from "ui"; <P className="rounded-xl p-1"><div className="rounded-xl"/></P>',
  ],
  invalid: [
    {
      code: '<div className="rounded-[16px] p-[4px]"><div className="rounded-[16px]"/></div>',
      errors: [{ ...radius, data: { px: 12 } }],
    },
    {
      code: 'h.div.class("rounded-xl p-1").children(h.div.class("rounded-xl"))',
      errors: [radius],
    },
  ],
})
