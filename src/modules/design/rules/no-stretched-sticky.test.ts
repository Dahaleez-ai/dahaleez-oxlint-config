import { ruleTester } from "../../../../test/rule-tester.ts"
import { noStretchedSticky } from "./no-stretched-sticky.ts"

const stretch = { messageId: "stretch" }
ruleTester("tsx").run("no-stretched-sticky", noStretchedSticky, {
  valid: [
    'h.div.class("grid md:block").children(h.aside.class("md:sticky"))',
    '<div className="grid items-start"><aside className="sticky top-0"/></div>',
    'h.div.class("grid").children(h.aside.class("sticky self-start"))',
    'const h=local; h.div.class("grid").children(h.aside.class("sticky"))',
    '<div className="grid"><aside className="sticky h-fit"/></div>',
    '<div className="flex"><aside className="sticky"/></div>',
    '<div className={grid}><aside className="sticky"/></div>',
    'import { Sidebar as S } from "ui"; <div className="grid"><S className="sticky"/></div>',
  ],
  invalid: [
    {
      code: 'h.div.class("grid").children(h.aside.class(c?"sticky":"self-start"))',
      errors: [stretch],
    },
    {
      code: '<div className="grid"><aside className="sticky top-0"/></div>',
      errors: [stretch],
    },
    {
      code: 'h.div.class("grid items-start").children(h.aside.class("sticky self-stretch"))',
      errors: [stretch],
    },
  ],
})
