import { ruleTester } from "../../../../test/rule-tester.ts"
import { overlayLifetime } from "./overlay-lifetime.ts"

const options = [
  { components: [{ name: "Sheet", from: "ui", persistent: true }] },
]
const imports = 'import { Sheet as Panel } from "ui"; '
const errors = [{ messageId: "mount" }]

ruleTester("tsx").run("overlay-lifetime", overlayLifetime, {
  valid: [
    { code: `${imports}<Panel open={shown}/>`, options },
    { code: `${imports}enabled && <Panel open={shown}/>`, options },
    { code: `${imports}shown && <Panel {...props}/>`, options },
    {
      code: `${imports}function View(Panel){return shown && <Panel open={shown}/>}`,
      options,
    },
    { code: `${imports}shown && Panel(h, {open:other})`, options },
    {
      code: `${imports}shown && <Panel open={shown}/>`,
      options: [
        { components: [{ name: "Sheet", from: "ui", persistent: false }] },
      ],
    },
  ],
  invalid: [
    {
      code: `${imports}shown && <Panel open={shown}/>`,
      options,
      errors: [{ messageId: "mount", line: 1, column: 46, endColumn: 67 }],
    },
    {
      code: `${imports}const visible = state.show; !visible ? null : <Panel open={state.show}/>`,
      options,
      errors,
    },
    {
      code: `${imports}shown ? Panel(h,{open:shown}) : null`,
      options,
      errors: [{ messageId: "mount", line: 1, column: 45, endColumn: 66 }],
    },
  ],
})
