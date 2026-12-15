import { ruleTester } from "../../../../test/rule-tester.ts"
import { noImpureTransition } from "./no-impure-transition.ts"

const machine = (states: string) => `import { createMachine } from "xstate"
let saves = 0
export const machine = createMachine({ context: { items: [] as string[], at: 0 }, initial: "idle", states: ${states} })`

ruleTester().run("no-impure-transition", noImpureTransition, {
  valid: [
    'import {createMachine} from "xstate"; const now=(Date)=>Date.now(); createMachine({on:{GO:()=>({context:{at:now(clock)}})}})',
    'import {createMachine} from "xstate"; const deferred=()=>()=>Date.now(); createMachine({on:{GO:()=>({context:{read:deferred()}})}})',
    'import {createMachine} from "xstate"; const now=()=>Date.now(); createMachine({on:{GO:(_,enq)=>{enq(()=>now())}}})',
    'import {createMachine} from "xstate"; const now=()=>Date.now(); createMachine({on:{GO:({now})=>({context:{at:now()}})}})',
    `import { setupEffect } from "@xstate/effect"
     import { Effect } from "effect"
     import { runSync } from "unrelated"
     setupEffect({}).createMachine({ entry: (_, enq) => {
       runSync()
       enq(() => Effect.runPromise(task))
     } })`,
    machine(`{
      idle: {
        entry: ({ context }, enq) => {
          enq(() => { console.log("entered", context.items); localStorage.setItem("seen", "1") })
        },
        on: {
          ADD: ({ context, event }) => {
            const items = [...context.items, event.item]
            items.sort()
            return { context: { items, at: event.at } }
          },
          SAVE: (_, enq) => {
            enq(async () => { await fetch("/save") })
            return { target: "saving" }
          },
          STAMP: ({ event }) => ({ context: { at: new Date(event.at).getTime() } }),
        },
      },
      saving: {},
    }`),
    `const createMachine = (config: object) => config
     createMachine({ on: { GO: ({ context }) => { context.x = Date.now() } } })`,
  ],
  invalid: [
    {
      code: 'import {setupEffect} from "@xstate/effect"; const now=()=>Date.now(); setupEffect({}).createMachine({on:{GO:()=>({context:{at:now()}})}})',
      errors: [{ messageId: "nondeterministic" }],
    },
    {
      code: 'import {createMachine} from "xstate"; function roll(){return Math.random()} createMachine({on:{GO:()=>({context:{value:roll()}})}})',
      errors: [{ messageId: "nondeterministic" }],
    },
    {
      code: `import { setupEffect } from "@xstate/effect"
             import { Effect as Fx } from "effect"
             import { runSync as execute } from "effect/Effect"
             setupEffect({}).createMachine({on: { SAVE: () => { Fx.runPromise(task); execute(task) } }})`,
      errors: [{ messageId: "sideEffect" }, { messageId: "sideEffect" }],
    },
    {
      code: `import {setupEffect as define} from "@xstate/effect"
             define({}).createMachine({
               invariants: { ready: () => Date.now() > 0 },
               invoke: { src: "child", onRejection: ({context}) => { context.failed = true } },
             })`,
      errors: [
        { messageId: "nondeterministic" },
        { messageId: "mutatesContext" },
      ],
    },
    {
      code: machine(
        "{ idle: { on: { ADD: ({ context, event }) => { context.items.push(event.item) } } } }"
      ),
      errors: [
        {
          message:
            "Do not mutate `context` in the `ADD` transition: development builds freeze context and the write throws. Return a new value instead, e.g. `return { context: { items: [...context.items, item] } }`.",
        },
      ],
    },
    {
      code: machine(
        `{ idle: { on: { SET: (args) => { args.context.at = 1; args.event.type = "X"; saves++ } } } }`
      ),
      errors: [
        {
          messageId: "mutatesContext",
          data: { where: "the `SET` transition" },
        },
        { messageId: "mutatesEvent", data: { where: "the `SET` transition" } },
        {
          message:
            "The `SET` transition writes `saves`, which lives outside the machine; machine functions must be pure. Keep the value in context and return `{ context: { … } }`, or move the write into `enq(() => { … })`.",
        },
      ],
    },
    {
      code: machine(
        "{ idle: { on: { STAMP: () => ({ context: { at: Date.now() } }) } } }"
      ),
      errors: [
        {
          message:
            "`Date.now` in the `STAMP` transition makes the machine nondeterministic: XState may evaluate machine functions more than once (`snapshot.can`, replay). Read the value where the event is sent and pass it in the event or input, e.g. `actor.send({ type: 'submit', at: Date.now() })`.",
        },
      ],
    },
    {
      code: machine(
        `{ idle: { entry: () => { console.log("hi"); fetch("/ping"); document.title = "x" } } }`
      ),
      errors: [
        {
          message:
            "`console.log` in `entry` is a side effect; machine functions must be pure because XState may evaluate them more than once. Queue it as an effect with `enq(() => { … })`, or move async work into `createAsyncLogic` invoked from the state.",
        },
        {
          messageId: "sideEffect",
          data: {
            what: "fetch",
            where: "`entry`",
            fix: "Queue it as an effect with `enq(() => { … })`, or move async work into `createAsyncLogic` invoked from the state.",
          },
        },
        {
          messageId: "sideEffect",
          data: {
            what: "document",
            where: "`entry`",
            fix: "Queue it as an effect with `enq(() => { … })`, or move async work into `createAsyncLogic` invoked from the state.",
          },
        },
      ],
    },
    {
      code: `import { setup } from "xstate"
             export const s = setup({ guards: { lucky: () => Math.random() > 0.5 } })
             export const machine = s.createMachine({
               context: () => ({ id: crypto.randomUUID(), at: new Date() }),
               initial: "a",
               states: { a: { type: "choice", choice: () => ({ target: window.innerWidth > 600 ? "b" : "c" }) }, b: {}, c: {} },
             })`,
      errors: [
        {
          messageId: "nondeterministic",
          data: { what: "Math.random", where: "guard `lucky`" },
        },
        {
          messageId: "nondeterministic",
          data: {
            what: "crypto.randomUUID",
            where: "the initial `context` factory",
          },
        },
        {
          messageId: "nondeterministic",
          data: { what: "new Date()", where: "the initial `context` factory" },
        },
        {
          message:
            "`window` in the `choice` function is a side effect; machine functions must be pure because XState may evaluate them more than once. Move it into an effect the transition queues with `enq(() => { … })`, or into an invoked actor.",
        },
      ],
    },
  ],
})
