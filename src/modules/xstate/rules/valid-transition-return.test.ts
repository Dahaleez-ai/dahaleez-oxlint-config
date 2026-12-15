import { ruleTester } from "../../../../test/rule-tester.ts"
import { validTransitionReturn } from "./valid-transition-return.ts"

const machine = (states: string) => `import { createMachine } from "xstate"
export const machine = createMachine({ context: { count: 0 }, initial: "idle", states: ${states} })`

ruleTester().run("valid-transition-return", validTransitionReturn, {
  valid: [
    `import { setupEffect } from "@xstate/effect"
     setupEffect({}).createMachine({
       on: {
         A: ({ reject: refuse }) => refuse([{ type: "blocked" }]),
         B: (args) => args.reject([{type: "invalid"}]),
         C: () => ({ reject: [{ type: "invalid", detail: "error" }] }),
         D: () => ({ context: { n: 1 }, ensures: { valid: ({ after }) => after.context.n > 0 } }),
         E: () => ({ reject: getReasons() }),
         F: () => reject([]),
       },
       invoke: { src: "child", onRejection: ({reject}) => reject([{type: "failed"}]) },
     })`,
    machine(`{
      idle: {
        entry: ({ context }) => ({ context: { count: context.count + 1 } }),
        exit: (_, enq) => { enq.log("bye") },
        on: {
          GO: ({ context, event }, enq) => {
            if (context.count > 3) return
            enq.log("go")
            return { target: "routing", context: { count: 0 }, reenter: false, meta: { by: "user" }, input: { id: "1" } }
          },
          SET: ({ context }) => ({ context: { ...context, count: 1 } }),
        },
      },
      routing: { type: "choice", choice: ({ context }) => (context.count > 0 ? { target: "idle" } : { target: "done", description: "empty" }) },
      done: { type: "final" },
    }`),
  ],
  invalid: [
    {
      code: machine(`{ idle: { on: {
        A: () => ({ reject: reasons, target: "done" }),
        B: () => ({ reject: reasons, context: {} }),
        C: () => ({ reject: reasons, reenter: true }),
        D: () => ({ reject: reasons, input: {} }),
        E: () => ({ reject: reasons, ensures: {} }),
      } } }`),
      errors: Array.from({ length: 5 }, () => ({
        messageId: "mixedRejection",
      })),
    },
    {
      code: machine(`{ idle: { on: {
        A: ({ reject }) => reject([]),
        B: (args) => args.reject([{ type: 1 }]),
        C: ({reject: decline}) => decline({ type: "bad" }),
        D: () => ({ reject: [{}] }),
        E: () => ({ reject: [] }),
        F: ({reject}) => reject(),
      } } }`),
      errors: Array.from({ length: 6 }, () => ({
        messageId: "invalidReasons",
      })),
    },
    {
      code: machine(
        "{ idle: {entry: () => ({reject: reasons}), exit: () => ({ensures: {}})} }"
      ),
      errors: [{ messageId: "unknownKey" }, { messageId: "unknownKey" }],
    },
    {
      code: machine(
        "{ idle: { on: { SET: ({ event }) => ({ count: event.count }) } } }"
      ),
      errors: [
        {
          message:
            "A transition function may return only `context`, `ensures`, `input`, `meta`, `reenter`, `target`; XState ignores `count`. If `count` is a context field, nest it: `{ context: { count: … } }`.",
        },
      ],
    },
    {
      code: machine(
        `{ idle: { on: { GO: () => ({ taget: "done" }) } }, done: {} }`
      ),
      errors: [{ messageId: "unknownKey" }],
    },
    {
      code: machine(
        `{ idle: { entry: () => ({ target: "done" }) }, done: {} }`
      ),
      errors: [
        {
          message:
            "`entry` functions cannot transition, so `target` is ignored. Move the transition to an `on`, `always` or `onDone` transition of this state.",
        },
      ],
    },
    {
      code: machine(
        "{ idle: { on: { INC: () => ({ context: ({ context }) => ({ count: context.count + 1 }) }) } } }"
      ),
      errors: [{ messageId: "contextMapper" }],
    },
    {
      code: machine(
        `{ idle: { on: { GO: () => "done", BOTH: () => [{ target: "done" }], NOPE: () => false } }, done: {} }`
      ),
      errors: [
        {
          message:
            "Return `{ target: 'done' }` instead of the bare string `'done'`.",
        },
        { messageId: "arrayResult", data: { role: "transition" } },
        {
          messageId: "invalidResult",
          data: { role: "transition", text: "false" },
        },
      ],
    },
    {
      code: machine(
        `{ idle: { type: "choice", choice: ({ context }) => { if (context.count > 0) return { target: "done" } } }, done: {} }`
      ),
      errors: [{ messageId: "choiceUndefined" }],
    },
    {
      code: machine(
        `{ idle: { type: "choice", choice: () => ({ reenter: true }) }, done: {} }`
      ),
      errors: [{ messageId: "choiceWithoutTarget" }],
    },
  ],
})
