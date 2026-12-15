import { ruleTester } from "../../../../test/rule-tester.ts"
import { noAsyncMachineFunction } from "./no-async-machine-function.ts"

ruleTester().run("no-async-machine-function", noAsyncMachineFunction, {
  valid: [
    `import { setupEffect } from "@xstate/effect"
     setupEffect({ actions: { run: async () => true } }).createMachine({
       invariants: { active: ({snapshot}) => snapshot.status === "active" },
       on: { GO: () => ({ ensures: { unchanged: ({before,after}) => before.value === after.value } }) },
     })`,
    `import { createAsyncLogic, createMachine } from "xstate"
     const save = createAsyncLogic({ run: async ({ input }: { input: { id: string } }) => input.id })
     export const machine = createMachine({
       actors: { save },
       guards: { isReady: (ready: boolean) => ready },
       initial: "idle",
       states: {
         idle: { on: { SAVE: (_, enq) => { enq(async () => { await Promise.resolve() }); return { target: "saving" } } } },
         saving: { invoke: { src: "save", input: { id: "1" }, onDone: { target: "idle" } } },
       },
     })`,
  ],
  invalid: [
    {
      code: `import * as X from "@xstate/effect"
             const builder = X.setupEffect({ guards: { allowed: async () => true } })
             const task = builder.createInvoke({ src: async () => 1, onRejection: async () => ({}) })
             builder.createMachine({
               invariants: { valid: async () => true },
               invoke: task,
               on: { GO: () => ({ ensures: { changed: async () => true } }) },
             })`,
      errors: ["allowed", "onRejection", "valid", "changed"].map((name) => ({
        messageId: "asyncFunction",
        data: { name },
      })),
    },
    {
      code: `import { createMachine } from "xstate"
             export const machine = createMachine({
               initial: "idle",
               states: { idle: { on: { SAVE: async ({ context }) => { await fetch("/save"); return { target: "idle" } } } } },
             })`,
      errors: [
        {
          message:
            "`SAVE` must be synchronous: XState never awaits machine functions, and a transition that returns a Promise throws an execution error. Move the awaited work into `createAsyncLogic({ run })`, invoke it from the state, and handle its result in `onDone`/`onError`; for fire-and-forget work use `enq(async () => { … })`.",
        },
      ],
    },
    {
      code: `import { setup } from "xstate"
             export const s = setup({ guards: { isAllowed: async (id: string) => id.length > 0 } })
             export const machine = s.createMachine({ entry: async () => undefined })`,
      errors: [
        { messageId: "asyncFunction", data: { name: "isAllowed" } },
        { messageId: "asyncFunction", data: { name: "entry" } },
      ],
    },
  ],
})
