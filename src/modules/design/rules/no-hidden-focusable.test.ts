import { ruleTester } from "../../../../test/rule-tester.ts"
import { noHiddenFocusable } from "./no-hidden-focusable.ts"

const errors = [{ messageId: "focus" }]

ruleTester("tsx").run("no-hidden-focusable", noHiddenFocusable, {
  valid: [
    "<input aria-hidden={1}/>",
    '<button aria-hidden style={{display:"none"}} className="visible"/>',
    "<button aria-hidden={undefined}/>",
    '<button aria-hidden="false">حفظ</button>',
    "<div aria-hidden><button disabled/></div>",
    "<fieldset disabled aria-hidden><input/></fieldset>",
    "<div aria-hidden><button disabled={disabled}/></div>",
    '<div aria-hidden><input type="hidden" tabIndex={0}/></div>',
    "<div aria-hidden><input type={type}/></div>",
    "<span aria-hidden tabIndex={-1}/>",
    '<button aria-hidden tabIndex="-1"/>',
    "<button aria-hidden tabIndex={order}/>",
    "<div aria-hidden><a>Open</a></div>",
    "<div aria-hidden><a href={url}/></div>",
    "<div aria-hidden={hide}><input/></div>",
    "<div aria-hidden><section inert><button/></section></div>",
    "<div inert><div aria-hidden><button/></div></div>",
    "<section hidden><button aria-hidden/></section>",
    '<div aria-hidden className="hidden"><button/></div>',
    '<div aria-hidden><button style={{display:"none"}}/></div>',
    "<div aria-hidden><button {...props}/></div>",
    "<div aria-hidden><Portal><button/></Portal></div>",
    'import { button as Action } from "ui"; <Action aria-hidden/>',
    'h.div.attr("aria-hidden","true").children(h.input.attr("disabled",""))',
    'h.div.attr("aria-hidden","true").children(h.button.attr("tabindex","-1"))',
    'function view(){const h=service;return h.button.attr("aria-hidden","true")}',
  ],
  invalid: [
    {
      code: '<div aria-hidden="true"><button>حفظ</button></div>',
      errors: [{ messageId: "focus", line: 1, column: 24 }],
    },
    { code: "<button aria-hidden disabled={false}/>", errors },
    {
      code: '<div aria-hidden><div aria-hidden={false}><a href="/">Home</a></div></div>',
      errors,
    },
    {
      code: "<div aria-hidden><select/><textarea/></div>",
      errors: [...errors, ...errors],
    },
    { code: "<span aria-hidden tabIndex={0}/>", errors },
    { code: "<div aria-hidden contentEditable/>", errors },
    {
      code: "const hide=true; <div aria-hidden={hide}><input readOnly/></div>",
      errors,
    },
    {
      code: 'h.div.attr("aria-hidden","true").children(h.button.children("Save"))',
      errors,
    },
    { code: 'h.span.attrs({"aria-hidden":"true",tabindex:"2"})', errors },
  ],
})
