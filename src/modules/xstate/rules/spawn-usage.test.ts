import { ruleTester } from "../../../../test/rule-tester.ts"
import { spawnUsage } from "./spawn-usage.ts"

const header = `import { createCallbackLogic, createMachine } from "xstate"
const connection = createCallbackLogic(() => () => undefined)
`

ruleTester().run("spawn-usage", spawnUsage, {
  valid: [
    `${header}export const machine = createMachine({
       actors: { connection },
       context: ({ spawn, actors }) => ({ connection: spawn(actors.connection, { id: "connection" }) }),
       on: {
         RECONNECT: (_, enq) => { enq.spawn("connection", { id: "replacement" }) },
         ADD: ({ event }, enq) => {
           if (event.fast) { enq.spawn("connection", { id: "a" }) } else { enq.spawn("connection", { id: "a" }) }
         },
       },
     })`,
  ],
  invalid: [
    {
      code: `${header}export const machine = createMachine({ actors: { connection }, context: ({ spawn }) => ({ ref: spawn("connection") }) })`,
      errors: [
        {
          message:
            "The context initializer's `spawn` accepts actor logic only: replace `spawn('connection')` with `spawn(actors.connection)`, taking `actors` from the same argument.",
        },
      ],
    },
    {
      code: `${header}export const machine = createMachine({ entry: ({ spawn }) => ({ context: { ref: spawn(connection) } }) })`,
      errors: [
        {
          message:
            "`entry` functions receive no `spawn` argument in v6: take `enq` as the second parameter and call `enq.spawn(logic, { id, input })`.",
        },
      ],
    },
    {
      code: `${header}export const machine = createMachine({ on: { ADD: (_, enq) => { enq.spawn(connection, { id: "w" }); enq.spawn(connection, { id: "w" }) } } })`,
      errors: [{ messageId: "duplicateId", data: { id: "w" } }],
    },
  ],
})
