import { ruleTester } from "../../../../test/rule-tester.ts"
import { invokeUsage } from "./invoke-usage.ts"

const machine = (
  states: string
) => `import { createAsyncLogic, createMachine, setup, types } from "xstate"
const fetchUser = createAsyncLogic({ run: async ({ input }: { input: { id: string } }) => input.id })
export const machine = createMachine({ actors: { fetchUser }, initial: "loading", states: ${states} })`

ruleTester().run("invoke-usage", invokeUsage, {
  valid: [
    `import { setupEffect as s } from "@xstate/effect"
     const builder = s({})
     const invokes = [builder.createInvoke({ src: async () => true, onRejection: () => ({ target: "retry" }) })]
     builder.createMachine({ invoke: invokes })`,
    machine(`{
      loading: {
        invoke: {
          id: "user",
          src: "fetchUser",
          input: ({ context }) => ({ id: "1" }),
          registryKey: "user",
          timeout: 5000,
          onTimeout: { target: "failed" },
          onDone: { target: "ready" },
          onError: { target: "failed" },
          onSnapshot: () => undefined,
        },
      },
      ready: { invoke: [{ src: fetchUser, input: { id: "2" } }, { src: ({ actors }) => actors.fetchUser, input: { id: "3" } }] },
      failed: {},
    }`),
    `import { setup, types } from "xstate"
     const s = setup({ schemas: { context: types<{ id: string }>() } })
     export const machine = s.createMachine({
       context: { id: "1" },
       initial: "loading",
       states: {
         loading: {
           invoke: s.createInvoke({
             schemas: { output: types<{ name: string }>() },
             input: ({ context }) => ({ id: context.id }),
             src: async ({ input }) => ({ name: input.id }),
             onDone: { target: "ready" },
           }),
         },
         ready: {},
       },
     })`,
  ],
  invalid: [
    {
      code: machine(`{ loading: { invoke: { src: "task", on: {} } } }`),
      errors: [{ messageId: "unknownKey" }],
    },
    {
      code: machine(`{ loading: { invoke: "fetchUser" } }`),
      errors: [
        {
          message:
            "`invoke` takes a config object: write `invoke: { src: 'fetchUser' }`.",
        },
      ],
    },
    {
      code: machine("{ loading: { invoke: { input: {} } } }"),
      errors: [{ messageId: "missingSrc" }],
    },
    {
      code: machine(
        `{ loading: { invoke: { src: async ({ input }) => fetch("/u"), onDone: { target: "loading" } } } }`
      ),
      errors: [{ messageId: "asyncSrc" }],
    },
    {
      code: machine("{ loading: { invoke: { src: 42 } } }"),
      errors: [
        {
          message:
            "`src` must be actor logic, the name of registered logic, or a function returning either; `42` is none of these.",
        },
      ],
    },
    {
      code: machine(
        `{ loading: { invoke: { src: "fetchUser", onDnoe: { target: "loading" }, autoForward: true } } }`
      ),
      errors: [
        {
          message:
            "`onDnoe` is not a v6 invoke key (did you mean `onDone`?). Valid keys: `id`, `input`, `onDone`, `onError`, `onRejection`, `onSnapshot`, `onTimeout`, `registryKey`, `src`, `timeout`.",
        },
        { messageId: "unknownKey" },
      ],
    },
    {
      code: machine(
        `{ loading: { invoke: { src: "fetchUser", schemas: {}, timeout: 100 } } }`
      ),
      errors: [
        { messageId: "schemasOutsideCreateInvoke" },
        { messageId: "timeoutWithoutOnTimeout" },
      ],
    },
  ],
})
