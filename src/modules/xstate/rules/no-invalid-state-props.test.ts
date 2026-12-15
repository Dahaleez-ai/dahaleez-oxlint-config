import { ruleTester } from "../../../../test/rule-tester.ts"
import { noInvalidStateProps } from "./no-invalid-state-props.ts"

const machine = (
  config: string
) => `import { createMachine, setup, types } from "xstate"
export const machine = createMachine(${config})`

ruleTester().run("no-invalid-state-props", noInvalidStateProps, {
  valid: [
    `import {setupEffect} from "@xstate/effect"
     setupEffect({}).createMachine({ initial: "on", states: {
       on: { on: { REMOVE: { target: "removing" } } }, removing: {}
     } })`,
    machine("{ invariants: { valid: ({snapshot}) => snapshot.context.ok } }"),
    `import { setupEffect, setup, createMachine } from "unrelated"
     import { createActor } from "xstate"
     createMachine({ typo: true })
     setup({}).createMachine({ typo: true })
     setupEffect({}).createMachine({ typo: true })`,
    `import { setupEffect } from "@xstate/effect"
     function build(setupEffect) { setupEffect({}).createMachine({ typo: true }) }`,
    `import { createActor } from "xstate"
     import * as X from "@xstate/effect"
     createActor(logic).createMachine({ typo: true })
     X.other().createMachine({ typo: true })`,
    `import type { setupEffect } from "@xstate/effect"
     setupEffect({}).createMachine({ typo: true })`,
    machine(`{
      id: "upload",
      version: "1",
      schemas: { context: types<{ attempts: number }>() },
      context: { attempts: 0 },
      actors: {},
      guards: {},
      actions: {},
      delays: { retry: 1000 },
      options: { maxIterations: 1000 },
      initial: "idle",
      states: {
        idle: { on: { START: { target: "sending" } }, tags: ["idle"], description: "Waiting" },
        sending: {
          timeout: "5s",
          onTimeout: { target: "failed" },
          invoke: { src: "upload", onDone: { target: "routing" } },
          entry: (_, enq) => { enq.log("sending") },
          exit: () => undefined,
        },
        routing: { type: "choice", choice: ({ context }) => ({ target: context.attempts > 2 ? "failed" : "done" }) },
        hist: { type: "history", history: "deep", target: "idle" },
        nested: { initial: "a", states: { a: {}, b: { type: "final", output: { ok: true } } }, onDone: { target: "done" } },
        failed: { after: { retry: { target: "sending" } }, always: ({ context }) => context.attempts > 3 ? { target: "done" } : undefined },
        done: { type: "final", meta: { label: "Done" }, id: "done", order: 1 },
      },
    }`),
    `import { setup } from "xstate"
     const s = setup({})
     export const idle = s.createStateConfig({ on: { GO: { target: "busy" } }, route: {} })`,
    `const createMachine = (config: object) => config
     createMachine({ entery: () => undefined, whatever: 1 })`,
  ],
  invalid: [
    {
      code: `import { setupEffect as configure } from "@xstate/effect"
             const builder = configure({}).extend({})
             const config = { initial: "idle", states: { idle: { invariants: {} } } } as const
             builder.createMachine(config)`,
      errors: [{ messageId: "unknownKey", line: 3 }],
    },
    {
      code: `import * as X from "@xstate/effect"
             const setup = X.setupEffect
             setup({}).createStateConfig({ entery: () => {} })
             X.setupEffect({}).createMachine({ onRejection: {} })`,
      errors: [{ messageId: "unknownKey" }, { messageId: "unknownKey" }],
    },
    {
      code: `import { createMachine as machine } from "xstate"
             const create = machine
             create({ onRejection: {} })`,
      errors: [{ messageId: "unknownKey" }],
    },
    {
      code: machine(
        `{ initial: "idle", states: { idle: { entery: () => ({ context: {} }) } } }`
      ),
      errors: [
        {
          message:
            "`entery` is not a v6 state node key (did you mean `entry`?). Valid keys: `after`, `always`, `description`, `entry`, `exit`, `history`, `id`, `initial`, `invoke`, `meta`, `on`, `onDone`, `onError`, `onTimeout`, `order`, `output`, `route`, `schemas`, `states`, `tags`, `target`, `timeout`, `type`.",
        },
      ],
    },
    {
      code: machine(`{ contxt: {}, initial: "a", states: { a: {} } }`),
      errors: [{ messageId: "unknownKey" }],
    },
    {
      code: machine(`{ initial: "a", states: { a: { context: { n: 1 } } } }`),
      errors: [{ messageId: "contextOnState" }],
    },
    {
      code: machine(
        `{ initial: "route", states: { route: { type: "choice", choice: () => ({ target: "a" }), on: { GO: { target: "a" } } }, a: {} } }`
      ),
      errors: [
        {
          message:
            "A choice state accepts only `choice`, `description`, `id`, `meta`, `order`, `route`, `schemas`, `tags`, `type`; `on` makes `createMachine` throw. Move it to a state that the `choice` function targets.",
        },
      ],
    },
    {
      code: machine(
        `{ initial: "route", states: { route: { type: "choice" } } }`
      ),
      errors: [{ messageId: "missingChoice" }],
    },
    {
      code: machine(
        `{ initial: "a", states: { a: { type: "compund", initial: "x", states: { x: {} } } } }`
      ),
      errors: [
        {
          message:
            "`type: 'compund'` is not a v6 state type. Use one of: `atomic`, `compound`, `parallel`, `final`, `history`, `choice`.",
        },
      ],
    },
    {
      code: machine(
        `{ initial: "a", states: { a: { target: "b" }, b: { type: "history", history: "deeper" } } }`
      ),
      errors: [
        {
          message:
            "`target` is only valid on a `type: 'history'` state. Add `type: 'history'` or remove `target`.",
        },
        {
          message:
            "`history: 'deeper'` is invalid. Use `'shallow'`, `'deep'` or a boolean.",
        },
      ],
    },
    {
      code: machine(
        `{ initial: "a", states: { a: { initial: "x" }, p: { type: "parallel", initial: "r", states: { r: {} } } } }`
      ),
      errors: [
        {
          message:
            "`initial` only applies to a compound state with child `states`; remove it from this atomic state.",
        },
        {
          message:
            "`initial` only applies to a compound state with child `states`; remove it from this parallel state.",
        },
      ],
    },
    {
      code: machine(`{ initial: "a", states: { a: { timeout: 1000 } } }`),
      errors: [{ messageId: "timeoutWithoutOnTimeout" }],
    },
  ],
})
