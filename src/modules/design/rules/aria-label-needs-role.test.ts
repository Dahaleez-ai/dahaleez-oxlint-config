import { ruleTester } from "../../../../test/rule-tester.ts"
import { ariaLabelNeedsRole } from "./aria-label-needs-role.ts"

const errors = [{ messageId: "role" }]

ruleTester("tsx").run("aria-label-needs-role", ariaLabelNeedsRole, {
  valid: [
    '<div role="group" aria-label="Options"/>',
    '<span role={role} aria-label="Options"/>',
    "<span aria-label={label}/>",
    '<div aria-labelledby="  "/>',
    '<button aria-label="حفظ"/>',
    '<section aria-label="News"/>',
    '<span aria-hidden aria-label="Close"/>',
    '<div contentEditable aria-label="Message"/>',
    '<div {...attrs} aria-label="Options"/>',
    '<Box aria-label="Options"/>',
    'h.div.attr("role","group").attr("aria-labelledby","settings")',
    'h.span.attr("aria-label",name)',
  ],
  invalid: [
    {
      code: '<div aria-label="Settings"/>',
      errors: [{ messageId: "role", line: 1, column: 16 }],
    },
    { code: '<span aria-labelledby="title"/>', errors },
    {
      code: '<div role=" " aria-label="الإعدادات" aria-labelledby="id"/>',
      errors,
    },
    { code: 'const label="Menu"; h.div.attr("aria-label",label)', errors },
    { code: 'h.span.attrs({"aria-labelledby":"title"})', errors },
  ],
})
