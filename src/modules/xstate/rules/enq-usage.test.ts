import { ruleTester } from "../../../../test/rule-tester.ts"
import { enqUsage } from "./enq-usage.ts"

const machine = (states: string) => `import { createMachine } from "xstate"
export const machine = createMachine({
  actions: { notify: (params: { msg: string }) => params.msg },
  context: { valid: false },
  initial: "idle",
  states: ${states},
})`

ruleTester().run("enq-usage", enqUsage, {
  valid: [
    machine(`{ idle: { on: {
      A: ({reject, event}, enqueue) => {
        if (!event.ok) return reject([{type: "invalid"}])
        enqueue.log("ok")
        return {target:"idle"}
      },
      B: ({reject, event}, enqueue) => {
        if (event.ok) { enqueue.log("ok"); return {} }
        return reject([{type: "invalid"}])
      },
      C: (args, enqueue) => {
        enqueue.log("ok")
        return other.reject([])
      },
      D: ({reject}, enqueue) => {
        function later(enqueue) { enqueue.log("different binding") }
        return reject([{type: "blocked"}])
      },
    } } }`),
    machine(`{
      idle: {
        on: {
          SUBMIT: ({ context, actions }, enq) => {
            if (!context.valid) return
            enq(actions.notify, { msg: "Submitting" })
            enq.raise({ type: "VALIDATED" })
            return { target: "sending" }
          },
          PING: ({ children }, enq) => {
            if (children.worker) {
              enq.sendTo(children.worker, { type: "PING" })
            }
          },
        },
      },
      sending: { entry: (_, enq) => { enq(() => Promise.resolve().then(() => "done")) } },
    }`),
  ],
  invalid: [
    {
      code: machine(`{ idle: { on: {
        A: (args, enq) => {
          const queue = enq
          const refuse = args.reject
          queue.log("x")
          return refuse(reasons)
        },
        B: (_, enq) => {
          enq.listen(worker, "event", () => { enq.log("late"); return event })
          enq.subscribeTo(worker, () => { enq.raise(event); return event })
        },
      } } }`),
      errors: [
        { messageId: "enqBeforeRejection" },
        { messageId: "deferredEnq" },
        { messageId: "deferredEnq" },
      ],
    },
    {
      code: `import {setupEffect as configure} from "@xstate/effect"
             configure({}).createMachine({
               on: {
                 A: ({ reject: decline }, queue) => { queue.log(1); return decline(reasons) },
                 B: (args, queue) => { queue(() => {}); return args.reject(reasons) },
                 C: (args, queue) => { queue.raise(event); return {reject: reasons} },
                 D: (args, queue) => { const ref = queue.spawn(worker); return ref ? {} : args.reject(reasons) },
               },
               invoke: { src: "worker", onRejection: ({reject}, queue) => { queue.log(1); return reject(reasons) } }
             })`,
      errors: [4, 5, 6, 7, 9].map((line) => ({
        messageId: "enqBeforeRejection",
        line,
      })),
    },
    {
      code: machine(
        `{ idle: { on: { SUBMIT: ({ context }, enq) => { enq.log("submit"); if (!context.valid) return; return { target: "idle" } } } } }`
      ),
      errors: [
        {
          message:
            "Returning nothing after calling `enq` takes the transition with the queued effects. To allow wildcard or parent transitions, return before calling `enq`.",
        },
      ],
    },
    {
      code: machine(
        `{ idle: { entry: (_, enq) => { enq(() => { enq.raise({ type: "LATER" }) }); setTimeout(() => enq({ type: "x" } as never), 10) } } }`
      ),
      errors: [
        {
          message:
            "`enq` is only valid while the transition function runs; this call runs later and throws in development (does nothing in production). Call `enq.raise(…)` directly in the function body.",
        },
        { messageId: "deferredEnq", data: { method: "" } },
      ],
    },
    {
      code: machine(
        `{ idle: { on: { GO: ({ actions }, enq) => { enq(actions.notify({ msg: "go" })) } } } }`
      ),
      errors: [
        {
          message:
            "`enq(actions.notify(…))` runs the action now, during the transition, and enqueues its return value. Pass the action and its params separately: `enq(actions.notify, params)`.",
        },
      ],
    },
  ],
})
