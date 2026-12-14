import { ruleTester } from "../../../../test/rule-tester.ts"
import { containOverlayScroll } from "./contain-overlay-scroll.ts"

const contain = { messageId: "contain" }
ruleTester("tsx").run("contain-overlay-scroll", containOverlayScroll, {
  valid: [
    '<div role="dialog" aria-modal={false} className="overflow-auto"/>',
    '<dialog className="overflow-auto overscroll-none"/>',
    'h.div.attr("role","dialog").children(h.div.class("overflow-y-auto overscroll-y-contain"))',
    'const h=local; h.dialog.class("overflow-auto")',
    '<div role={role} className="overflow-auto"/>',
    '<div role="dialog" aria-modal="false" className="overflow-auto"/>',
    'import {Dialog as D} from "ui"; <D><div className="overflow-y-auto"/></D>',
    '<main className="overflow-auto"/>',
  ],
  invalid: [
    {
      code: '<dialog><section><div className="overflow-y-auto overscroll-x-contain"/></section></dialog>',
      errors: [contain],
    },
    {
      code: 'h.div.attr("role","alertdialog").children(h.div.class("overflow-auto"))',
      errors: [contain],
    },
    {
      code: 'const role="dialog"; <div role={role} className="overflow-y-scroll"/>',
      errors: [contain],
    },
  ],
})
