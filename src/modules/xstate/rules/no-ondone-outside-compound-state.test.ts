import { ruleTester } from "../../../../test/rule-tester.ts"
import { noOndoneOutsideCompoundState } from "./no-ondone-outside-compound-state.ts"

const machine = (states: string) => `import { createMachine } from "xstate"
export const machine = createMachine({ initial: "idle", states: ${states} })`

ruleTester().run(
  "no-ondone-outside-compound-state",
  noOndoneOutsideCompoundState,
  {
    valid: [
      machine(`{
      idle: { initial: "a", states: { a: { on: { NEXT: { target: "b" } } }, b: { type: "final" } }, onDone: { target: "both" } },
      both: { type: "parallel", states: { x: { initial: "y", states: { y: { type: "final" } } } }, onDone: ({ event }) => ({ target: "loading" }) },
      loading: { invoke: { src: "load", onDone: { target: "done" } } },
      done: { type: "final" },
    }`),
    ],
    invalid: [
      {
        code: machine(
          `{ idle: { onDone: { target: "done" } }, done: { type: "final" } }`
        ),
        errors: [
          {
            message:
              "`onDone` on an atomic state never fires: it is taken when a final child of a compound or parallel state is reached. Move it to the parent state that has child `states`, or into the `invoke` config if it handles an actor's completion.",
          },
        ],
      },
      {
        code: machine(
          `{ idle: {}, done: { type: "final", onDone: { target: "idle" } }, hist: { type: "history", onDone: { target: "idle" } } }`
        ),
        errors: [
          { messageId: "onDoneNeverFires", data: { kind: "a `final`" } },
          { messageId: "onDoneNeverFires", data: { kind: "a `history`" } },
        ],
      },
      {
        code: `import { createMachine } from "xstate"
             createMachine({ onDone: { target: ".x" } })`,
        errors: [
          {
            messageId: "onDoneNeverFires",
            data: {
              kind: "a machine root without child `states`, which is an atomic",
            },
          },
        ],
      },
    ],
  }
)
