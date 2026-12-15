import { ruleTester } from "../../../../test/rule-tester.ts"
import { entryExitAction } from "./entry-exit-action.ts"

ruleTester().run("entry-exit-action", entryExitAction, {
  valid: [
    `import { createMachine } from "xstate"
     const onEnter = () => ({ context: { entered: true } })
     export const machine = createMachine({
       actions: { track: (params: { name: string }) => params.name },
       context: { entered: false },
       entry: onEnter,
       exit: ({ actions }, enq) => { enq(actions.track, { name: "exit" }) },
     })`,
  ],
  invalid: [
    {
      code: `import {setupEffect as configure} from "@xstate/effect"
             const entry = ["log"] as const
             configure({}).createMachine({ entry })`,
      errors: [{ messageId: "arrayAction" }],
    },
    {
      code: `import { createMachine } from "xstate"
             export const machine = createMachine({ entry: "track", exit: ["a", "b"], states: { a: { entry: { type: "track", params: {} } } } })`,
      errors: [
        {
          message:
            "`entry: 'track'` throws in v6: write `entry: ({ actions }, enq) => { enq(actions.track) }`, passing any params as the second `enq` argument.",
        },
        { messageId: "arrayAction", data: { key: "exit" } },
        { messageId: "objectAction", data: { key: "entry" } },
      ],
    },
  ],
})
