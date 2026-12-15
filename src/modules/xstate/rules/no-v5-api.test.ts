import { ruleTester } from "../../../../test/rule-tester.ts"
import { noV5Api } from "./no-v5-api.ts"

ruleTester().run("no-v5-api", noV5Api, {
  valid: [
    `import { setupEffect, createMachine, assign, createActor } from "other"
     import { setup } from "xstate"
     createMachine({types:{}}, {})
     setupEffect({ services: {} }).createMachine({ on: { NEXT: "next" } })
     createActor(logic, { systemId: "a" })
     setup({}).createMachine({entry: () => worker.spawn(job, {systemId:"ok"})})`,
    `import { createMachine, createAsyncLogic, types } from "xstate"
     const fetchUser = createAsyncLogic({ run: async ({ input }: { input: { id: string } }) => input.id })
     export const machine = createMachine({
       schemas: { context: types<{ count: number }>(), events: { INC: types<{}>() } },
       context: { count: 0 },
       actors: { fetchUser },
       initial: "idle",
       states: {
         idle: {
           on: {
             INC: ({ context }) => ({ context: { count: context.count + 1 } }),
             LOAD: { target: "loading" },
             "xstate.done.actor": { matches: { actorId: "job" }, target: "loading" },
           },
         },
         loading: { invoke: { src: "fetchUser", registryKey: "fetcher", onDone: { target: "idle" } } },
       },
     })`,
    `import { createActor } from "xstate"
     declare const machine: never
     createActor(machine, { registryKey: "root", input: {} })`,
    `import { useActor } from "@xstate/react"
     export { useActor }`,
    `const createMachine = (config: object, extra: object) => [config, extra]
     createMachine({ types: {} }, { actions: {} })`,
    `import { assign } from "./local-assign"
     assign({ count: 1 })`,
  ],
  invalid: [
    {
      code: `import { setupEffect as make } from "@xstate/effect"
             const builder = make({ services: {} })
             builder.createMachine({
               on: { "xstate.rejection.actor.task": { target: "error" } },
               invoke: { src: "task", onRejection: "invalid" }
             })`,
      errors: [
        { messageId: "removedMachineKey" },
        { messageId: "suffixedLifecycleEvent" },
        { messageId: "stringTransition" },
      ],
    },
    {
      code: `import { createMachine, assign, fromPromise } from "xstate"`,
      errors: [
        {
          message:
            "`assign` is not exported by xstate v6: return a shallow `{ context: { … } }` patch from the transition, entry or exit function. Remove `assign` from the import.",
        },
        { messageId: "removedExport" },
      ],
    },
    {
      code: `import * as X from "xstate"
             X.interpret(X.createMachine({}))`,
      errors: [{ messageId: "removedExport" }],
    },
    {
      code: `import { useMachine } from "@xstate/react"`,
      errors: [
        {
          message:
            "`useMachine` from `@xstate/react` is deprecated in v6: use `useActor`.",
        },
      ],
    },
    {
      code: `import { produce } from "@xstate/immer"`,
      errors: [{ messageId: "removedModule" }],
    },
    {
      code: `import { createMachine } from "xstate"
             createMachine({ types: {} as { context: { n: number } }, predictableActionArguments: true, context: { n: 0 } })`,
      errors: [
        { messageId: "removedMachineKey" },
        {
          message:
            "`predictableActionArguments` is a v5 machine key that v6 rejects or ignores: delete it; effects always run in order.",
        },
      ],
    },
    {
      code: `import { setup } from "xstate"
             setup({ services: {} }).createMachine({}, { actions: {} })`,
      errors: [
        { messageId: "removedMachineKey" },
        { messageId: "implementationsArgument" },
      ],
    },
    {
      code: `import { createMachine } from "xstate"
             createMachine({
               initial: "idle",
               states: {
                 idle: {
                   activities: ["beep"],
                   on: {
                     GO: "busy",
                     PICK: [{ target: "busy" }, { target: "idle" }],
                     SAVE: { target: "busy", guard: "isValid", actions: "save" },
                   },
                   after: { 1000: "busy" },
                 },
                 busy: { always: "idle" },
               },
             })`,
      errors: [
        { messageId: "removedStateKey" },
        {
          message:
            "Bare string transitions throw in v6: write `{ target: 'busy' }`.",
        },
        { messageId: "transitionArray" },
        { messageId: "removedTransitionKey" },
        { messageId: "removedTransitionKey" },
        { messageId: "stringTransition", data: { target: "busy" } },
        { messageId: "stringTransition", data: { target: "idle" } },
      ],
    },
    {
      code: `import { createMachine } from "xstate"
             createMachine({ on: { "xstate.done.actor.job": { target: ".done" } }, states: { done: {} } })`,
      errors: [
        {
          message:
            "`xstate.done.actor.job` never matches in v6: key the transition by `'xstate.done.actor'` and select it with `matches: { actorId: 'job' }`.",
        },
      ],
    },
    {
      code: `import { createMachine, createActor } from "xstate"
             declare const child: never
             const machine = createMachine({
               invoke: { src: child, systemId: "child" },
               entry: (_, enq) => { enq.spawn(child, { systemId: "other" }) },
             })
             createActor(machine, { systemId: "root", state: undefined })`,
      errors: [
        {
          message:
            "`systemId` is not a v6 invoke option: rename it to `registryKey`.",
        },
        {
          message:
            "`systemId` is not a v6 spawn option: rename it to `registryKey`.",
        },
        {
          message:
            "`systemId` is not a v6 createActor option: rename it to `registryKey`.",
        },
        {
          message:
            "`state` is not a v6 createActor option: restore with `restoreActor(logic, snapshot)` from `xstate/persist`.",
        },
      ],
    },
  ],
})
