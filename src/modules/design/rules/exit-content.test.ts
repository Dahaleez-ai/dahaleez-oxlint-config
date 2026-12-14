import { ruleTester } from "../../../../test/rule-tester.ts"
import { exitContent } from "./exit-content.ts"

const options = [
  { components: [{ name: "Sheet", from: "ui", retainOnExit: true }] },
]
const imports = 'import { Sheet as Panel } from "ui"; '

ruleTester("tsx").run("exit-content", exitContent, {
  valid: [
    { code: `${imports}<Panel open={shown}><Body/></Panel>`, options },
    {
      code: `${imports}<Panel open={shown}>{ready && <Body/>}</Panel>`,
      options,
    },
    {
      code: `${imports}<Panel open={shown}>{shown ? <Body/> : <Closing/>}</Panel>`,
      options,
    },
    {
      code: `${imports}function View(Panel){return <Panel open={shown}>{shown && <Body/>}</Panel>}`,
      options,
    },
    {
      code: `${imports}Panel(h, {open:shown}).children(retained && h.div)`,
      options,
    },
    {
      code: `${imports}<Panel open={shown}>{shown && <Body/>}</Panel>`,
      options: [
        { components: [{ name: "Sheet", from: "ui", retainOnExit: false }] },
      ],
    },
  ],
  invalid: [
    {
      code: `${imports}<Panel open={shown}>{shown && <Body/>}</Panel>`,
      options,
      errors: [{ messageId: "retain", line: 1, column: 58, endColumn: 74 }],
    },
    {
      code: `${imports}Panel(h,{open:state.shown}).children(state.shown ? h.div : null)`,
      options,
      errors: [{ messageId: "retain", line: 1, column: 74, endColumn: 100 }],
    },
  ],
})
