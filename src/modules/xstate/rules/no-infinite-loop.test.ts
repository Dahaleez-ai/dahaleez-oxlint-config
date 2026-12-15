import { ruleTester } from "../../../../test/rule-tester.ts"
import { noInfiniteLoop } from "./no-infinite-loop.ts"

const machine = (states: string) => `import { createMachine } from "xstate"
export const machine = createMachine({ id: "m", context: { count: 0 }, initial: "idle", states: ${states} })`

ruleTester().run("no-infinite-loop", noInfiniteLoop, {
  valid: [
    machine(
      '{ idle: {always:{target:"back"}}, back:{always: (args) => args.context.ok ? {target:"idle"} : undefined} }'
    ),
    machine(
      '{ idle: {always:{target:"back"}}, back:{always:{matches:{attempt:0},target:"idle"}} }'
    ),
    machine(
      '{ idle: {always:{target:"back"}}, back:{always:{target:"idle"}}, ...extra }'
    ),
    machine(
      '{ idle: {always:{target:"back"}}, back:{on:{RESET:{target:"idle"}}} }'
    ),
    machine(
      `{ idle: { always: { to: ({context}) => context.ready ? { target: "done" } : undefined } }, done: {} }`
    ),
    machine(`{ idle: { always: () => ({ reject: [{ type: "blocked" }] }) } }`),
    machine(
      `{ idle: { always: ({reject}) => reject([{ type: "blocked" }]) } }`
    ),
    machine(`{ idle: { always: { target: "ready" } }, ready: {} }`),
    machine(
      `{ idle: { always: ({ context }) => (context.count > 3 ? { target: "ready" } : undefined) }, ready: {} }`
    ),
    machine(`{
      idle: {
        always: ({ context }) => {
          if (context.count < 3) return { context: { count: context.count + 1 } }
          return { target: "ready" }
        },
      },
      ready: {},
    }`),
    machine(`{
      idle: {
        always: ({ context }, enq) => {
          if (context.count === 0) return
          enq.log("counting")
          return { target: "ready" }
        },
      },
      ready: {},
    }`),
    machine(`{ idle: { on: { GO: { target: "idle" } } } }`),
  ],
  invalid: [
    {
      code: machine(
        '{ idle:{always:{target:"back"}}, back:{always:{target:"idle"}} }'
      ),
      errors: [{ messageId: "cycle" }],
    },
    {
      code: machine(
        '{ idle:{always:{target:"a"}}, a:{always:{target:"b"}}, b:{always:{target:"c"}}, c:{always:{target:"a"}} }'
      ),
      errors: [{ messageId: "cycle" }],
    },
    {
      code: machine(
        '{ idle:{initial:"first",states:{first:{always:{target:"second"}}, second:{always:{target:"first"}}}} }'
      ),
      errors: [{ messageId: "cycle" }],
    },
    {
      code: machine(`{ idle: { always: { to: () => ({ target: "idle" }) } } }`),
      errors: [{ messageId: "alwaysTaken" }],
    },
    {
      code: machine("{ idle: { always: { context: { count: 1 } } } }"),
      errors: [
        {
          message:
            "This `always` transition is taken on every microstep and has no target, so XState re-runs it until the actor fails with InfiniteTransitionError. Write it as a function that returns `undefined` (before calling `enq`) once its condition no longer holds, and target a different state.",
        },
      ],
    },
    {
      code: machine(
        `{ idle: { always: { target: "idle" } }, other: { id: "other", always: { target: "#other" } } }`
      ),
      errors: [
        { messageId: "alwaysTaken", data: { reason: "targets its own state" } },
        { messageId: "alwaysTaken", data: { reason: "targets its own state" } },
      ],
    },
    {
      code: machine(
        `{ idle: { always: ({ context }) => ({ target: "#m.idle", context: { count: context.count + 1 } }) } }`
      ),
      errors: [
        { messageId: "alwaysTaken", data: { reason: "targets its own state" } },
      ],
    },
    {
      code: machine(`{ idle: { always: (_, enq) => { enq.log("tick") } } }`),
      errors: [{ messageId: "alwaysTaken", data: { reason: "has no target" } }],
    },
    {
      code: machine(
        `{ idle: { always: ({ context }) => { if (context.count > 2) { return { target: "idle" } } } } }`
      ),
      errors: [
        {
          message:
            "This `always` result targets its own state and returns no `context` patch, so the condition that selected it still holds on the next microstep and it loops forever. Return `{ target: '<another state>' }`, or add a `context` patch that makes the condition false.",
        },
      ],
    },
  ],
})
