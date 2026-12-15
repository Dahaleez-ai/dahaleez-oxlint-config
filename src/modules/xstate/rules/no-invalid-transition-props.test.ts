import { ruleTester } from "../../../../test/rule-tester.ts"
import { noInvalidTransitionProps } from "./no-invalid-transition-props.ts"

const machine = (states: string) => `import { createMachine } from "xstate"
export const machine = createMachine({ initial: "idle", states: ${states} })`

ruleTester().run("no-invalid-transition-props", noInvalidTransitionProps, {
  valid: [
    machine(
      '{ idle: {on:{A:{target:"#root"},B:{target:".child"},C:{target:"tree.child"},D:{target:computed}}} }'
    ),
    machine('{ idle: {on:{GO:{target:"dynamic"}}}, ...states }'),
    machine('{ idle: {on:{GO:{target:"dynamic"}}}, [key]:{} }'),
    machine(`{
      idle: {
        on: {
          GO: { target: "busy", reenter: true, description: "Start", meta: { label: "go" }, input: { id: "1" } },
          SET: { context: ({ context, event }) => ({ ...context, value: event.value }) },
          "xstate.done.actor": { matches: { actorId: "job" }, target: "busy" },
          ROUTE: { matches: { kind: "a" }, to: ({ event }) => ({ target: event.kind === "a" ? "busy" : "idle" }) },
          IGNORE: undefined,
        },
        after: { 500: { target: "busy" } },
      },
      busy: { invoke: { src: "job", onDone: { target: "idle", context: { done: true } } } },
    }`),
  ],
  invalid: [
    {
      code: machine('{ idle: {on:{GO:{target:"missing"}}} }'),
      errors: [{ messageId: "missing" }],
    },
    {
      code: `import { setupEffect } from "@xstate/effect"
             setupEffect({}).createMachine({
               on: { GO: { reject: [] }, NEXT: { ensures: {} } },
               invoke: { src: "child", onRejection: { on: {} } }
             })`,
      errors: [
        { messageId: "unknownKey" },
        { messageId: "unknownKey" },
        { messageId: "unknownKey" },
      ],
    },
    {
      code: machine(`{ idle: { on: { GO: { traget: "busy" } } }, busy: {} }`),
      errors: [
        {
          message:
            "`traget` is not a v6 transition key (did you mean `target`?). Valid keys: `context`, `description`, `input`, `matches`, `meta`, `reenter`, `target`, `to`. For conditions or effects, write the transition as a function `(args, enq) => ({ target, context })`.",
        },
      ],
    },
    {
      code: machine(
        `{ idle: { always: { target: "busy", internal: false } }, busy: { invoke: { src: "job", onError: { target: "idle", data: 1 } } } }`
      ),
      errors: [{ messageId: "unknownKey" }, { messageId: "unknownKey" }],
    },
    {
      code: machine(
        `{ idle: { on: { SEND: { target: "sending", invoke: { src: "send" } } } }, sending: {} }`
      ),
      errors: [{ messageId: "invokeInTransition" }],
    },
    {
      code: machine(
        `{ idle: { on: { GO: { target: "a", to: () => ({ target: "b" }) } } }, a: {}, b: {} }`
      ),
      errors: [{ messageId: "toWithTarget" }],
    },
  ],
})
