import { ruleTester } from "../../../../test/rule-tester.ts"
import { registryKey } from "./registry-key.ts"

const machine = (states: string) => `import { createMachine } from "xstate"
export const machine = createMachine({ initial: "a", states: ${states} })`

ruleTester().run("registry-key", registryKey, {
  valid: [
    machine(`{
      a: { invoke: { src: "worker", registryKey: "worker" }, on: { GO: { target: "b" } } },
      b: { invoke: { src: "worker", registryKey: "worker" }, entry: (_, enq) => { enq.spawn("worker", { registryKey: "spawned" }) } },
      p: {
        type: "parallel",
        states: {
          left: { invoke: { src: "worker", registryKey: "left" } },
          right: { invoke: { src: "worker", registryKey: "right" } },
        },
      },
    }`),
  ],
  invalid: [
    {
      code: machine(
        `{ a: { invoke: [{ src: "worker", registryKey: "worker" }, { src: "worker", registryKey: "worker" }] } }`
      ),
      errors: [
        {
          message:
            "Registry key `worker` is already used by an actor that can run at the same time; registering it twice errors the actor. Give each actor a distinct `registryKey`.",
        },
      ],
    },
    {
      code: machine(`{
        p: {
          type: "parallel",
          invoke: { src: "worker", registryKey: "shared" },
          states: {
            left: { invoke: { src: "worker", registryKey: "region" } },
            right: { initial: "x", states: { x: { invoke: { src: "worker", registryKey: "region" } } } },
          },
        },
        q: { initial: "y", invoke: { src: "worker", registryKey: "outer" }, states: { y: { invoke: { src: "worker", registryKey: "outer" } } } },
      }`),
      errors: [
        { messageId: "duplicateKey", data: { key: "region" } },
        { messageId: "duplicateKey", data: { key: "outer" } },
      ],
    },
    {
      code: machine(
        `{ a: { invoke: { src: "worker", registryKey: "" }, entry: (_, enq) => { enq.spawn("worker", { registryKey: 7 }) } } }`
      ),
      errors: [
        {
          message:
            "`registryKey` must be a non-empty string naming the actor in the system registry, e.g. `registryKey: 'notifications'`.",
        },
        { messageId: "invalidKey" },
      ],
    },
  ],
})
