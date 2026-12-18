import { describe, expect, it } from "vitest"

import { findingsOf, lintProject } from "../oxlint.ts"

const CONFIG = `import { effect } from "dahaleez-oxlint-config/effect"
import { defineConfig } from "oxlint"

export default defineConfig({
  extends: [effect({ roots: ["src/app.ts"], promiseZones: ["src/routes/**"] })],
  env: effect().env,
})
`

/**
 * `program.ts` and the Promise zone `routes/user.ts` report nothing. The
 * configured root `app.ts` may run the program, so only the advice to use
 * `runMain` remains; `main.ts` matches a default root but not the configured
 * ones, so it reports the run as well.
 */
const FILES = {
  "src/conversions.ts": `import { Array, Effect, Option, pipe } from "effect"

export const program = Effect.gen(function* () {
  const value = yield* Effect.succeed(1)

  return { value }
})

export const positive = (items: ReadonlyArray<number>): ReadonlyArray<number> =>
  Array.filter(items, (n) => n > 0)

export const empty = (items: ReadonlyArray<string>): boolean =>
  Array.isReadonlyArrayEmpty(items)

export const unwrap = (item: Option.Option<string>): string | undefined =>
  Option.getOrUndefined(item)

export const double = (item: Option.Option<number>): number | undefined =>
  pipe(item, Option.map((n) => n * 2), Option.getOrUndefined)
`,
  "src/guard.ts": `import { Effect } from "effect"

export const empty = (items: ReadonlyArray<string>) => Effect.succeed(items.length === 0)
`,
  "src/collect.ts": `import { Array } from "effect"

export const positive = (items: ReadonlyArray<number>): ReadonlyArray<number> =>
  Array.flatMap(items, (n) => n > 0 ? [n] : [])
`,
  "src/unwrap.ts": `import { Option } from "effect"

export const unwrap = (item: Option.Option<string>): string | undefined =>
  Option.match(item, { onNone: () => undefined, onSome: (value) => value })
`,
  "src/pipe.ts": `import { Option, pipe } from "effect"

export const unwrap = (item: Option.Option<string>): string | undefined => pipe(item, Option.getOrUndefined)
`,
  "src/inline.ts": `import { Effect } from "effect"

export const program = Effect.gen(function* () {
  return { value: yield* Effect.succeed(1) }
})
`,
  "src/zod.d.ts": `declare module "zod" {
  export const z: { readonly string: () => string }
}
`,
  "src/schema.ts": `import { z } from "zod"

export const name: string = z.string()
`,
  "src/user.ts": `import { Effect as Fx } from "effect"

export const loadUser = (id: string) => Fx.succeed(id).pipe(Fx.orDie)
`,
  "src/program.ts": `import { Effect } from "effect"

export const program: Effect.Effect<number> = Effect.succeed(1)
`,
  "src/app.ts": `import { Effect } from "effect"

import { program } from "./program.ts"

Effect.runFork(program)
`,
  "src/main.ts": `import { Effect } from "effect"

import { program } from "./program.ts"

Effect.runFork(program)
`,
  "src/run.ts": `import { Effect } from "effect"

import { program } from "./program.ts"

export const result = Effect.runPromise(program)
`,
  "src/routes/user.ts": `import { Effect } from "effect"

import { program } from "../program.ts"

export const handler = (): Promise<number> => Effect.runPromise(program)
`,
  "src/fetcher.ts": `import { Effect } from "effect"

export const one: Effect.Effect<number> = Effect.succeed(1)

export const load = async (): Promise<number> => {
  const value = await Promise.resolve(1)

  return value
}
`,
}

describe("effect()", () => {
  it("reports exactly the findings its rules, roots and Promise zones produce", async () => {
    const diagnostics = await lintProject({
      config: CONFIG,
      dependencies: { effect: "^4.1.7" },
      files: FILES,
    })
    expect(findingsOf(diagnostics)).toStrictEqual([
      "src/app.ts @dahaleez/effect(prefer-run-main)",
      "src/collect.ts @dahaleez/effect(prefer-filter-map)",
      "src/fetcher.ts @dahaleez/effect(no-promise-in-effect-code)",
      "src/guard.ts @dahaleez/effect(prefer-array-guards)",
      "src/inline.ts @dahaleez/effect(no-inline-yield)",
      "src/main.ts @dahaleez/effect(no-run-outside-root)",
      "src/main.ts @dahaleez/effect(prefer-run-main)",
      "src/pipe.ts @dahaleez/effect(prefer-pipe-style)",
      "src/run.ts @dahaleez/effect(no-run-outside-root)",
      "src/schema.ts @dahaleez/effect(banned-imports)",
      "src/unwrap.ts @dahaleez/effect(prefer-named-combinators)",
      "src/user.ts @dahaleez/effect(effect-import-style)",
      "src/user.ts @dahaleez/effect(no-effect-ordie)",
    ])
  })
})

it("keeps clock advice with Effect and uses Temporal inside promise zones", async () => {
  const now =
    'import { Effect } from "effect"\nexport const current = Effect.sync(() => new Date())\n'
  const result = await lintProject({
    config: CONFIG,
    files: {
      "src/core.ts": now,
      "src/routes/date.ts": now,
      "src/birthday.ts": 'export const date = new Date("2026-12-01")',
    },
  })
  expect(
    findingsOf(result).filter(
      (line) =>
        line.includes("prefer-temporal") || line.includes("no-raw-globals")
    )
  ).toStrictEqual([
    "src/birthday.ts @dahaleez/typescript(prefer-temporal)",
    "src/core.ts @dahaleez/effect(no-raw-globals)",
    "src/routes/date.ts @dahaleez/typescript(prefer-temporal)",
  ])
})

it("enforces Effect policies as errors and keeps retry bounds at approved adapters", async () => {
  const diagnostics = await lintProject({
    config: CONFIG.replace(
      "roots:",
      'retryBoundaries: ["src/adapter.ts"], roots:'
    ),
    dependencies: { effect: "^4.1.7" },
    files: {
      "src/adapter.ts":
        'import {Effect,Schedule} from "effect"; export const a=Effect.retry(work,Schedule.forever)',
      "src/service.ts":
        'import {Effect,Schema,Cache} from "effect"; export class StoreError extends Schema.TaggedError<StoreError>()("StoreError",{}){}; export const read=Effect.option(work); export const c=Cache.make({capacity:1,lookup}); export const a=Effect.retry(work,{times:1}); export const f=Effect.forkDetach(work)',
    },
  })
  const policies = diagnostics.filter((d) =>
    d.code.startsWith("@dahaleez/effect(")
  )
  expect(policies.every((d) => d.severity === "error")).toBe(true)
  expect(findingsOf(policies)).toStrictEqual([
    "src/adapter.ts @dahaleez/effect(bounded-retry)",
    "src/service.ts @dahaleez/effect(cache-policy)",
    "src/service.ts @dahaleez/effect(namespaced-errors)",
    "src/service.ts @dahaleez/effect(no-fork-detach)",
    "src/service.ts @dahaleez/effect(no-swallowed-failure)",
    "src/service.ts @dahaleez/effect(retry-at-boundaries)",
  ])
})
