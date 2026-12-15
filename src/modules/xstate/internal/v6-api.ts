/** XState beta declarations and migration guidance used by the rules and API compatibility tests. */
export const XSTATE_VERSION = "6.0.0-beta.12"

/** Next_RegularStateNodeConfig members that are not typed `never`. */
export const STATE_NODE_KEYS: ReadonlySet<string> = new Set([
  "after",
  "always",
  "description",
  "entry",
  "exit",
  "history",
  "id",
  "initial",
  "invoke",
  "meta",
  "on",
  "onDone",
  "onError",
  "onTimeout",
  "order",
  "output",
  "route",
  "schemas",
  "states",
  "tags",
  "target",
  "timeout",
  "type",
])

/** Next_ChoiceStateNodeConfig members that are not typed `never`. */
export const CHOICE_STATE_KEYS: ReadonlySet<string> = new Set([
  "choice",
  "description",
  "id",
  "meta",
  "order",
  "route",
  "schemas",
  "tags",
  "type",
])

/** Next_MachineConfig adds these to the root state node. */
export const MACHINE_ONLY_KEYS: ReadonlySet<string> = new Set([
  "actions",
  "actors",
  "context",
  "delays",
  "guards",
  "invariants",
  "migrate",
  "options",
  "version",
])

export const MACHINE_KEYS: ReadonlySet<string> = new Set([
  ...STATE_NODE_KEYS,
  ...MACHINE_ONLY_KEYS,
])

export const STATE_TYPES: ReadonlySet<string> = new Set([
  "atomic",
  "compound",
  "parallel",
  "final",
  "history",
  "choice",
])

/** Next_StaticTransitionConfig plus the `to` function form of Next_TransitionConfigOrTarget. */
export const TRANSITION_KEYS: ReadonlySet<string> = new Set([
  "context",
  "description",
  "input",
  "matches",
  "meta",
  "reenter",
  "target",
  "to",
])

/** The object a TransitionConfigFunction may return. */
export const TRANSITION_RESULT_KEYS: ReadonlySet<string> = new Set([
  "context",
  "ensures",
  "input",
  "meta",
  "reenter",
  "target",
])

export const REJECTION_RESULT_KEYS: ReadonlySet<string> = new Set(["reject"])

/** The object an entry or exit Action may return. */
export const ACTION_RESULT_KEYS: ReadonlySet<string> = new Set([
  "children",
  "context",
])

/** Next_ChoiceTarget. */
export const CHOICE_RESULT_KEYS: ReadonlySet<string> = new Set([
  "description",
  "input",
  "meta",
  "reenter",
  "target",
])

/** Next_InvokeConfigBase plus the `src` and `input` of Next_InvokeConfig. */
export const INVOKE_KEYS: ReadonlySet<string> = new Set([
  "id",
  "input",
  "onDone",
  "onError",
  "onRejection",
  "onSnapshot",
  "onTimeout",
  "registryKey",
  "src",
  "timeout",
])

/** CreateAsyncInvokeConfig accepts `schemas` on `s.createInvoke(...)` only. */
export const CREATE_INVOKE_KEYS: ReadonlySet<string> = new Set([
  ...INVOKE_KEYS,
  "schemas",
])

export const TRANSITION_PROPERTIES = [
  "always",
  "onDone",
  "onError",
  "onTimeout",
] as const

export const INVOKE_TRANSITION_PROPERTIES = [
  "onDone",
  "onError",
  "onRejection",
  "onSnapshot",
  "onTimeout",
] as const

/** Exports removed from `xstate`, each mapped to what an author writes instead. */
export const REMOVED_EXPORTS: ReadonlyMap<string, string> = new Map([
  [
    "assign",
    "return a shallow `{ context: { … } }` patch from the transition, entry or exit function",
  ],
  ["raise", "call `enq.raise(event)` inside the transition function"],
  ["sendTo", "call `enq.sendTo(ref, event)` inside the transition function"],
  [
    "sendParent",
    "call `enq.sendTo(parent, event)` with `parent` from the function arguments",
  ],
  ["forwardTo", "call `enq.sendTo(ref, event)` inside the transition function"],
  ["emit", "call `enq.emit(event)` inside the transition function"],
  ["log", "call `enq.log(...)` inside the transition function"],
  ["cancel", "call `enq.cancel(id)` inside the transition function"],
  [
    "enqueueActions",
    "write one `(args, enq) => { … }` transition function and call `enq` in it",
  ],
  ["spawnChild", "call `enq.spawn(logic, options)` inside the function"],
  ["stopChild", "call `enq.stop(ref)` inside the function"],
  ["stop", "call `enq.stop(ref)` inside the function"],
  ["and", "combine conditions with `&&` inside the transition function"],
  ["or", "combine conditions with `||` inside the transition function"],
  ["not", "negate the condition with `!` inside the transition function"],
  ["stateIn", "check `self.getSnapshot().matches('state')`"],
  ["interpret", "use `createActor(machine)`"],
  ["Interpreter", "use the `Actor` type returned by `createActor`"],
  ["InterpreterFrom", "use `ActorRefFrom<typeof machine>`"],
  ["AnyInterpreter", "use `AnyActor`"],
  ["fromPromise", "use `createAsyncLogic({ run: async ({ input }) => … })`"],
  ["PromiseActorLogic", "use the logic type returned by `createAsyncLogic`"],
  ["PromiseActorRef", "use `ActorRefFrom<typeof asyncLogic>`"],
  ["PromiseSnapshot", "use `SnapshotFrom<typeof asyncLogic>`"],
  [
    "fromTransition",
    "use `createStepLogic({ context, run: ({ context, event }) => ({ context: … }) })`",
  ],
  ["TransitionActorLogic", "use the logic type returned by `createStepLogic`"],
  ["TransitionActorRef", "use `ActorRefFrom<typeof stepLogic>`"],
  ["TransitionSnapshot", "use `SnapshotFrom<typeof stepLogic>`"],
  ["fromCallback", "use `createCallbackLogic` (same signature)"],
  ["fromObservable", "use `createObservableLogic` (same signature)"],
  ["fromEventObservable", "use `createEventObservableLogic` (same signature)"],
  ["GuardPredicate", "type guards as plain predicate functions"],
  ["GuardArgs", "type guards as plain predicate functions"],
  [
    "getInitialSnapshot",
    "use `initialTransition(logic, input)` and take the first tuple element",
  ],
  [
    "getNextSnapshot",
    "use `transition(logic, snapshot, event)` and take the first tuple element",
  ],
  ["spawn", "call `enq.spawn(logic, options)` inside the function"],
  ["send", "call `enq.raise(event)` or `enq.sendTo(ref, event)`"],
  ["choose", "branch with `if` inside one transition function"],
  ["pure", "branch with `if` inside one transition function"],
  ["Machine", "use `createMachine(config)`"],
  ["createLogic", "use `createStepLogic`"],
  ["listenerLogic", "use `createListenerLogic()`"],
  ["subscriptionLogic", "use `createSubscriptionLogic()`"],
  ["serializeMachine", "use `machineToJSON`"],
  ["createMachineFromConfig", "use `machineFromJSON`"],
  ["checkStateIn", "use `snapshot.matches('#id')`"],
  ["getEffectDescriptor", "use `describeExecutableEffect`"],
])

/** Replacements named by REMOVED_EXPORTS; each must be exported by the installed `xstate`. */
export const REPLACEMENT_EXPORTS: ReadonlyArray<string> = [
  "ActorRefFrom",
  "AnyActor",
  "SnapshotFrom",
  "createActor",
  "createAsyncLogic",
  "createCallbackLogic",
  "createEventObservableLogic",
  "createListenerLogic",
  "createMachine",
  "createObservableLogic",
  "createStepLogic",
  "createSubscriptionLogic",
  "describeExecutableEffect",
  "initialTransition",
  "machineFromJSON",
  "machineToJSON",
  "setup",
  "transition",
  "types",
]

export const REMOVED_MODULES: ReadonlyMap<string, string> = new Map([
  ["xstate/actions", "use `enq` methods inside transition functions"],
  ["xstate/guards", "write guard conditions inline in transition functions"],
  ["xstate/dev", "use the `inspect` option of `createActor`"],
  ["xstate/scxml", "import `createMachineFromSCXML` from `@xstate/scxml`"],
  [
    "@xstate/immer",
    "return a new `{ context: { … } }` patch from the transition function",
  ],
  [
    "@xstate/inspect",
    "use the `inspect` option of `createActor` or `@statelyai/sdk/inspect`",
  ],
])

/** Exports still present but marked deprecated in api-stability.json, keyed by module. */
export const DEPRECATED_EXPORTS: ReadonlyMap<
  string,
  ReadonlyMap<string, string>
> = new Map([["@xstate/react", new Map([["useMachine", "use `useActor`"]])]])

/** v5 keys that v6 rejects or ignores on the machine config (migration guide §28). */
export const REMOVED_MACHINE_KEYS: ReadonlyMap<string, string> = new Map([
  [
    "types",
    "declare contracts under `schemas`, e.g. `schemas: { context: types<Context>(), events: { submit: types<{ id: string }>() } }`",
  ],
  [
    "tsTypes",
    "delete it and declare contracts under `schemas` (typegen was removed)",
  ],
  [
    "schema",
    "rename it to `schemas` and give each contract a Standard Schema or `types<T>()`",
  ],
  ["services", "rename it to `actors`"],
  ["devTools", "delete it and pass `inspect` to `createActor(...)`"],
  ["predictableActionArguments", "delete it; effects always run in order"],
  ["preserveActionOrder", "delete it; effects always run in order"],
  ["strict", "delete it"],
  ["internalEvents", "move each event schema into `schemas.internalEvents`"],
])

export const REMOVED_STATE_KEYS: ReadonlyMap<string, string> = new Map([
  ["activities", "invoke the activity's logic with `invoke: { src: logic }`"],
  ["contextSchema", "declare `schemas: { context }` on the state"],
])

export const REMOVED_TRANSITION_KEYS: ReadonlyMap<string, string> = new Map([
  [
    "guard",
    "write the transition as a function and return `undefined` when the guard fails, e.g. `({ context, guards }) => guards.isReady(context.ready) ? { target: 'next' } : undefined`",
  ],
  [
    "cond",
    "write the transition as a function and return `undefined` when the condition fails",
  ],
  [
    "actions",
    "write the transition as a function `(args, enq) => { enq(actions.name, params); return { target } }`",
  ],
])

export const REMOVED_ACTOR_OPTIONS: ReadonlyMap<string, string> = new Map([
  ["systemId", "rename it to `registryKey`"],
  [
    "state",
    "restore with `restoreActor(logic, snapshot)` from `xstate/persist`",
  ],
  [
    "snapshot",
    "restore with `restoreActor(logic, snapshot)` from `xstate/persist`",
  ],
  ["devTools", "pass `inspect` instead"],
  ["parent", "create children through `invoke`, `spawn` or `enq.spawn`"],
  ["deferEvents", "delete it"],
  ["execute", "delete it"],
])

export const ACTOR_LOGIC_CREATORS: ReadonlySet<string> = new Set([
  "createAsyncLogic",
  "createCallbackLogic",
  "createEventObservableLogic",
  "createListenerLogic",
  "createMachine",
  "createObservableLogic",
  "createStepLogic",
  "createSubscriptionLogic",
])

/** Category lifecycle events; their v5 suffixed forms (`xstate.done.actor.<id>`) never match in v6. */
export const LIFECYCLE_EVENTS: ReadonlyMap<string, string> = new Map([
  ["xstate.done.actor", "actorId"],
  ["xstate.error.actor", "actorId"],
  ["xstate.rejection.actor", "actorId"],
  ["xstate.snapshot.actor", "actorId"],
  ["xstate.timeout.actor", "actorId"],
  ["xstate.done.state", "stateId"],
  ["xstate.timeout.state", "stateId"],
  ["xstate.after", "stateId"],
])
