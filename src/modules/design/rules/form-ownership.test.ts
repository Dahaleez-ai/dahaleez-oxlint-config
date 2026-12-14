import { ruleTester } from "../../../../test/rule-tester.ts"
import { formOwnership } from "./form-ownership.ts"

const errors = [{ messageId: "form" }]

ruleTester("tsx").run("form-ownership", formOwnership, {
  valid: [
    'const id = "edit"; <body><button type="submit" form={id}/><form id="edit"/></body>',
    '<body><input type="text" form="external"/></body>',
    '<body><button type="button" form="external"/></body>',
    '<body><button type={mode} form="external"/></body>',
    '<body><button type="submit" form={id}/></body>',
    '<body><button form="edit"/><form id={id}/></body>',
    '<body><button form="edit"/><form {...props}/></body>',
    '<body><button form="edit"/>{createPortal(node,host)}</body>',
    '<body><button form="edit"/><ExternalForm/></body>',
    '<footer><button type="submit" form="external"/></footer>',
    'import {button as Submit} from "ui"; <body><Submit type="submit" form="edit"/></body>',
    'h.body.children(h.form.attr("id","edit"), h.button.attr("form","edit"))',
    'function view(){const h=service;return h.body.children(h.button.attr("form","edit"))}',
  ],
  invalid: [
    {
      code: '<html><body><button type="submit" form="edit"/></body></html>',
      errors: [{ messageId: "form", line: 1, column: 39, endColumn: 45 }],
    },
    { code: '<body><><form id="old"/><button form="edit"/></></body>', errors },
    {
      code: '<body><div id="edit"/><input type="image" form="edit"/></body>',
      errors,
    },
    {
      code: 'h.body.children(h.input.attr("type","submit").attr("form","edit"))',
      errors: [{ messageId: "form", line: 1, column: 58, endColumn: 64 }],
    },
  ],
})
