import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireScrollPadding } from "./require-scroll-padding.ts"

const padding = { messageId: "padding" }
ruleTester("tsx").run("require-scroll-padding", requireScrollPadding, {
  valid: [
    'h.ul.attr("role","menu").class(padded ? "p-4" : "overflow-auto")',
    '<ul role="menu" className="overflow-y-auto p-2 scroll-py-2"/>',
    'h.div.attr("role","listbox").class("py-4 scroll-p-4 overflow-auto")',
    '<div className="overflow-auto p-4"/>',
    'h.div.attr("role","menu").class("overflow-auto px-4")',
    'const h=local; h.div.attr("role","menu").class("overflow-auto p-4")',
    '<div role={role} className="overflow-auto p-4"/>',
    'import {Menu as M} from "ui"; <M role="menu" className="p-2 overflow-auto"/>',
  ],
  invalid: [
    {
      code: '<ul role="menu" className={c?"overflow-auto p-2":"scroll-py-2"}/>',
      errors: [padding],
    },
    {
      code: '<div role="menu" className="overflow-y-auto p-2 scroll-px-2"/>',
      errors: [{ ...padding, data: { replacement: "scroll-py-2" } }],
    },
    {
      code: 'h.div.attr("role","listbox").class("overflow-auto py-4")',
      errors: [padding],
    },
  ],
})
