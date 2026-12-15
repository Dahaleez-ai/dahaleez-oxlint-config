import { ruleTester } from "../../../../test/rule-tester.ts"
import { noDanglingLabel } from "./no-dangling-label.ts"

const errors = [{ messageId: "target" }]

ruleTester("tsx").run("no-dangling-label", noDanglingLabel, {
  valid: [
    '<label htmlFor="external">Email</label>',
    "<body><label>Phone<input/></label></body>",
    '<body><label htmlFor="name">Name</label><input id="name"/></body>',
    '<body><label htmlFor="status"/><output id="status"/></body>',
    "<body><label htmlFor={id}/></body>",
    '<body><label htmlFor="x"/><input id={id}/></body>',
    '<body><label htmlFor="x"/><input {...props}/></body>',
    '<body><label htmlFor="x"/><Field/></body>',
    '<body><label htmlFor="x"/>{condition && <input id="x"/>}</body>',
    '<body><label htmlFor="x"/><div dangerouslySetInnerHTML={html}/></body>',
    'h.body.children(h.label.attr("for","x"),h.select.attr("id","x"))',
    'h.main.children(h.label.attr("for","x"))',
  ],
  invalid: [
    {
      code: '<html><body><label htmlFor="email">البريد</label></body></html>',
      errors,
    },
    { code: '<body><label for="x"/><div id="x"/></body>', errors },
    {
      code: '<body><label htmlFor="x"/><input id="x" type="hidden"/></body>',
      errors,
    },
    {
      code: 'const id="email"; <body><><label htmlFor={id}/><input id="Email"/></></body>',
      errors,
    },
    {
      code: 'h.body.children(h.label.attr("for","x").children("Name"),h.input.attr("id","y"))',
      errors,
    },
  ],
})
