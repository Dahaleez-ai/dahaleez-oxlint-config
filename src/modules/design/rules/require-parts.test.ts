import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireParts } from "./require-parts.ts"

const title = { name: "Heading", from: "ui" }
const panel = { name: "Sheet", from: "ui", dialogTitle: title }
const options = [{ components: [panel] }]
const visible = [{ components: [{ ...panel, requiredParts: [title] }] }]
const imports = 'import { Sheet as Panel, Heading as Title } from "ui"; '
const errors = [{ messageId: "name" }]
const missing = [{ messageId: "part" }]

ruleTester("tsx").run("require-parts", requireParts, {
  valid: [
    {
      code: `${imports}import {Unknown} from "ui"; Panel(h,state).children(Unknown(h))`,
      options: visible,
      settings: { effectOptionsIndex: { ui: { Sheet: 2 } } },
    },
    '<dialog aria-label="Save"/>',
    '<dialog title="Save"/>',
    '<div role="dialog" aria-labelledby="external"/>',
    '<body><h2 id="save">Save</h2><dialog aria-labelledby="save"/></body>',
    "<dialog aria-label={name}/>",
    "<dialog {...props}/>",
    "<dialog><Content/></dialog>",
    "<dialog>{createPortal(content,host)}</dialog>",
    "<dialog>{children}</dialog>",
    "const loop = <>{loop}</>; <dialog>{loop}</dialog>",
    '<div role="group"/>',
    "<Dialog/>",
    'h.dialog.attr("aria-label","Save")',
    {
      code: `${imports}<Panel><><Title>Save</Title></></Panel>`,
      options: visible,
    },
    { code: `${imports}<Panel aria-label="Save"/>`, options },
    { code: `${imports}function View(Panel){return <Panel/>}`, options },
    {
      code: `${imports}Panel(h,{}).children(Title(h,{}).children("Save"))`,
      options: visible,
    },
    { code: `${imports}<Panel><Wrapper/></Panel>`, options: visible },
  ],
  invalid: [
    {
      code: `${imports}import {Body} from "ui"; Panel(h,state).children(Body(h,state).children("Edit"))`,
      options: [
        {
          components: [
            { ...panel, requiredParts: [title] },
            { name: "Body", from: "ui", parent: { name: "Sheet", from: "ui" } },
          ],
        },
      ],
      settings: { effectOptionsIndex: { ui: { Sheet: 2, Body: 2 } } },
      errors: missing,
    },
    {
      code: "<dialog/>",
      errors: [{ messageId: "name", line: 1, column: 0, endColumn: 9 }],
    },
    { code: "<dialog><h2>Unlinked title</h2></dialog>", errors },
    { code: '<div role="alertdialog" aria-label="   "/>', errors },
    { code: '<div role="dialog" aria-labelledby=""/>', errors },
    { code: '<body><dialog aria-labelledby="missing"/></body>', errors },
    {
      code: '<body><span id="empty"/><dialog aria-labelledby="empty"/></body>',
      errors,
    },
    {
      code: 'h.dialog.children("Save")',
      errors: [{ messageId: "name", line: 1, column: 0, endColumn: 25 }],
    },
    { code: "h.dialog", errors },
    { code: 'h.div.attr("role","dialog")', errors },
    { code: `${imports}<Panel/>`, options, errors },
    { code: `${imports}<Panel><Title/></Panel>`, options, errors },
    {
      code: `${imports}<Panel aria-label="Save"/>`,
      options: visible,
      errors: missing,
    },
    {
      code: `${imports}Panel(h,{}).attr("aria-label","Save")`,
      options: visible,
      errors: missing,
    },
    { code: `${imports}<Panel/>`, options: visible, errors: missing },
    {
      code: `${imports}Panel(h,{}).children(h.div.children("Details"))`,
      options,
      errors,
    },
  ],
})
