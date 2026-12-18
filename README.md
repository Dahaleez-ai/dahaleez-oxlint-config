# dahaleez-oxlint-config

Strict [oxlint](https://oxc.rs) configs for TypeScript, React and Effect 4,
with matching [oxfmt](https://oxc.rs/docs/guide/usage/formatter) and tsconfig
presets.

Every rule is an error. The custom rules' messages say how to fix the code.

## Install

```sh
pnpm add -D dahaleez-oxlint-config oxlint tsrs@^7.1.0
```

You need Node 22.18 or later. Oxlint automatically uses `tsrs-lint` from
`tsrs`. The TypeScript, React and Effect presets enable both type-aware
rules and TypeScript diagnostics by default. Run `pnpm exec oxlint` to
check linted files. Keep the project-wide type check for files outside
the lint scope and for Effect diagnostics.

For quick local feedback, run `pnpm exec tsrs --fast --noEmit`. Fast mode
uses extra caches and can change diagnostics. Keep the default checker
settings in CI. For editor integration, see [Oxc’s SDK setup](https://oxc.rs/docs/guide/usage/typechecker.html#use-tsrs-in-your-editor).

## Use

Create `oxlint.config.ts` in the project root:

```ts
import { typescript } from "dahaleez-oxlint-config/typescript"
import { defineConfig } from "oxlint"

export default defineConfig({
  extends: [typescript()],
  env: typescript().env,
})
```

Then run `oxlint`.

Keep the `env` line. oxlint does not read `env` from an extended config, so
without it `window`, `process` and other globals are reported as undefined in
JavaScript files.

The config file must be TypeScript. oxlint's JSON config cannot load an npm
package.

## Entries

| Import | Use it for |
| --- | --- |
| `dahaleez-oxlint-config/typescript` | Any TypeScript project |
| `dahaleez-oxlint-config/react` | React web apps. Includes everything in `typescript()`. |
| `dahaleez-oxlint-config/effect` | Effect 4 code. Includes everything in `typescript()`. |
| [`dahaleez-oxlint-config/design`](docs/design.md) | Add UI design checks to an existing preset. |

A React app with an Effect backend uses both:

```ts
import { effect } from "dahaleez-oxlint-config/effect"
import { react } from "dahaleez-oxlint-config/react"
import { defineConfig } from "oxlint"

export default defineConfig({
  extends: [react(), effect()],
  env: react().env,
})
```

The order does not matter. The Effect rules only report code that uses
Effect.

### Design checks for agents

Add `design()` after your base preset. It checks classes and inline styles
in JSX and Effect UI, with no project configuration required.

```ts
import { design } from "dahaleez-oxlint-config/design"
import { effect } from "dahaleez-oxlint-config/effect"
import { defineConfig } from "oxlint"

export default defineConfig({
  extends: [effect(), design()],
  env: effect().env,
})
```

For React use `extends: [react(), design()]` and `env: react().env`.
The shared static and logical class checks run once. To give agents your
exact replacement utilities, component imports and variants, follow the
[design configuration examples](docs/design.md).

### XState 6

The [13 machine checks](docs/rules/xstate.md) run as errors when TypeScript,
React or Effect detects XState 6. They follow imports and aliases from
`xstate` and `@xstate/effect`, including `setupEffect().createMachine()`.
The checks cover transition results, rejected events, queued actions,
purity, invoke and spawn configuration, and removed v5 APIs.

Use `effect({ xstate: true })` when a workspace root cannot see the dependency.
For a mixed v5 and v6 workspace, keep the v6 rules in the v6 package config.
You can also apply the standalone preset alongside another Oxlint config.

```ts
import { xstate } from "dahaleez-oxlint-config/xstate"
import { defineConfig } from "oxlint"

export default defineConfig({ extends: [xstate()] })
```

The rules check static sibling targets and unconditional cycles between
simple siblings. Dynamic targets and state maps assembled with spreads
need runtime tests. Keep the official `xstate-effect/no-inline-effect` check
for inline Effect logic. The compatibility suite exercises XState
`6.0.0-beta.12` and `@xstate/effect` `1.0.0-beta.5`.

## Rules

- 453 rules with `typescript()`, 591 with `react()` and 518 with `effect()`,
  counted with every library module on. Opting into JSDoc adds five checks.
- `design()` enables 86 checks, including two shared with React. The package
  ships 250 custom rules. Project-specific checks use the contracts and
  token inventories you supply.
- The lint run also reports TypeScript compiler errors.
- The base presets turn off a few rules in test files, config files,
  `.d.ts` files and JavaScript files, where those rules do not fit.

The three base presets require function properties for callbacks so
`strictFunctionTypes` can check their parameter types. Declaration files may retain method overloads. When a loop schedules
work that reads a changing variable, capture its value for that iteration.
This check also flags synchronous closures that read a reassigned variable.

Use the result of `toReversed()` or `toSorted()` for a reordered copy on
ES2023 runtimes. The rules allow Effect’s immutable array helpers. With
types, they distinguish arrays, tuples and array-constrained parameters
from custom methods. Without types, they fall back to the method name.

All three presets flag separated accessors, ambiguous regex literals,
escaped newlines in quoted strings and empty import attribute lists.
JavaScript files also get a check for `new Buffer()`. TypeScript uses typed
deprecation diagnostics for that API.

The `no-redundant-array-arguments` rule flags `flat(1)`, `xs.splice(i, xs.length)`
and `xs.splice(i, Infinity)` on arrays. It leaves insertions and custom
collection methods alone. Without types it checks only array literals.

The full list, with what each rule reports, is in
[docs/README.md](docs/README.md).

## Comments

The TypeScript, React and Effect presets reject prose comments by default
except a single line explaining a business decision the code cannot convey.

```ts
// business-decision: Merchant contracts cap refunds at 30 days.
export const refundWindowDays = 30
```

Use at least 10 characters after the marker and keep the comment body within
120 characters. The rule checks the format. Reviewers assess the rationale.
Tool directives still work. Give lint suppressions an inline reason.

Pass `{ jsdoc: true }` to `typescript()`, `react()` or `effect()` to allow
documentation on declarations. The preset checks for conflicting access
tags, duplicate or orphaned properties, misplaced `@implements` and missing
names on `@param` and `@property`. It accepts custom tags such as Effect’s
`@category` and TypeDoc’s `@typeParam`. Ordinary comments still follow the
same rules.

To keep the previous `// why:` and `// what:` style, set
`@dahaleez/typescript/no-comments` to `["error", { allowTechnical: true }]`.
If you also enable JSDoc, use `["error", { jsdoc: "allow", allowTechnical: true }]`
because a rule override replaces the entire options object.
The React rule `@dahaleez/react/require-effect-reason` is now opt-in.

## Library modules

Some rules only make sense with a specific library. They turn on when that
library is in your `package.json`.

| Module | Entry | Turns on with |
| --- | --- | --- |
| `@dahaleez/xstate` | TypeScript, React and Effect | `xstate` 6 or `@xstate/effect` alone |
| `@dahaleez/vitest` | TypeScript, React and Effect | `vitest` or `@effect/vitest` |
| `@dahaleez/query` | `react()` | `@tanstack/react-query` |
| `@dahaleez/tailwind` | `react()` | `tailwindcss` |
| `@dahaleez/i18n` | `react()` | i18next, Lingui, react-intl, use-intl, next-intl or Paraglide |

To force a module on or off, pass its option:

```ts
react({ i18n: false, tailwind: true })
```

## Options

```ts
typescript({
  vitest: true, // force the Vitest rules on or off
  xstate: true, // force v6 checks when detection is unavailable
  typeCheck: true, // report TypeScript compiler errors (default: true)
})

react({
  reactCompiler: true, // set false if you do not use the React Compiler
  query: true,
  tailwind: true,
  i18n: true,
})

effect({
  ui: true, // check Effect UI components and test harnesses (default: true)
  // Files that start the program. Running Effects is allowed here.
  // Default: **/main.{ts,mts,cts,tsx}, **/bin/** and **/scripts/**
  roots: ["src/main.ts"],
  // Files where Promises are expected, such as framework route handlers.
  promiseZones: ["src/routes/**"],
})
```

### Dates and time

`typescript()`, `react()` and `effect()` enable two date rules as errors.
Use `Temporal.PlainDate.from("2026-12-01")` for a calendar date and
`Temporal.Instant.from(value)` for an offset timestamp. Choose a polyfill
when your target runtime lacks Temporal. The rules do not install one or
rewrite dates automatically.

- `prefer-temporal` reports native Date construction, calls, parsing,
  UTC construction, type references and `instanceof Date`. It permits
  `new Date(instant.epochMilliseconds)` for legacy boundaries and allows
  `Date.now()` by default. Set `allowDateNow: false` to check that call.
  In Effect files the active clock rule still recommends `Clock` or
  `DateTime` for time reads so tests can control time.
- `prefer-temporal-over-libraries` checks runtime imports, re-exports,
  dynamic imports and global `require` calls, including subpaths of
  `moment`, `moment-timezone`, `dayjs`, `date-fns`, `date-fns-tz`,
  `@date-fns/*`, `luxon`, `spacetime` and `timeago.js`. Type-only imports
  are allowed. Use `libraries` to replace this list or `allow` for exceptions.

```ts
const rules = {
  "@dahaleez/typescript/prefer-temporal": ["error", { allowDateNow: false }],
  "@dahaleez/typescript/prefer-temporal-over-libraries": ["error", { allow: ["date-fns/locale"] }],
}
```

For optional checks against a trusted Git baseline, see
[Protect the lint configuration](docs/design.md#protect-the-lint-configuration).


### Function complexity

The TypeScript, React and Effect presets check JavaScript and TypeScript
functions. Each limit defaults to 20. A score of 20 passes and 21 reports an error. Set either limit to
`false` to disable just that check.

```ts
typescript({ complexity: { cognitive: 15, cyclomatic: 10 } })
react({ complexity: { cognitive: 12, cyclomatic: false } })
```

- `@dahaleez/typescript/max-cognitive-complexity` measures how much control
  flow a reader has to keep in mind. It starts at zero and adds extra points
  for nesting. The message lists up to three of the largest contributors.
- `eslint/complexity` uses Oxlint's classic cyclomatic complexity metric.
  It starts at one and adds a point for each decision, regardless of depth.

In Effect code, each generator and callback has its own score. For example,
two nested `if` statements in an `Effect.gen` body or an `Effect.match`
handler score 3 on both measures. Neither `yield*` nor calls such as
`Effect.match` and `Effect.catchTag` add points by themselves.

For example, these functions check the same three boolean fields.

```ts
const nested = (draft: Draft): boolean => {
  if (draft.ready) {
    if (draft.reviewed) {
      if (draft.approved) {
        return true
      }
    }
  }

  return false
}

const canPublish = (draft: Draft): boolean =>
  draft.ready && draft.reviewed && draft.approved
```

| Form | Cognitive | Cyclomatic |
| --- | ---: | ---: |
| Three nested `if` statements | 6 (1 + 2 + 3) | 4 (1 + 3 decisions) |
| Three guard clauses with early returns | 3 (1 + 1 + 1) | 4 (1 + 3 decisions) |
| One chain of two `&&` operators | 1 (one run) | 3 (1 + 2 decisions) |

### Vitest

All three presets enable the [Vitest rules](docs/rules/vitest.md) when
your project declares `vitest` or `@effect/vitest`. Pass `vitest: false`
to disable the group. All five checks below report errors by default.

| Rule under `@dahaleez/vitest/` | What it flags |
| --- | --- |
| `no-fixed-wait-in-tests` | Fixed sleeps, including `Effect.sleep` in live tests |
| `no-flake-masking` | Positive retries, `flakyTest` and timeouts above 10,000 ms |
| `no-flake-masking-timeout` | Other explicit test, hook and config timeouts, including computed values |
| `no-test-doubles` | Implemented mocks, global API and prototype replacements, and `Layer.mock` |
| `no-unsignaled-poll` | Ineffective polls, repeated scheduler yields and polling spies or request counts |

An empty `vi.fn()` or a `vi.spyOn()` that observes the real implementation
is fine. Await the operation that produces the call before asserting on the
spy. Use `recorderNames` on `no-unsignaled-poll` to replace the default list
of request and call logs.

To change the timeout limit, keep both values equal so each timeout gets
one diagnostic. For example, set these entries in `rules` for a 5-second limit.

```ts
export default defineConfig({
  extends: [typescript()],
  env: typescript().env,
  rules: {
    "@dahaleez/vitest/no-flake-masking": ["error", { maxTimeoutMs: 5000 }],
    "@dahaleez/vitest/no-flake-masking-timeout": ["error", { coveredAboveMs: 5000 }],
  },
})
```

Set `no-flake-masking-timeout` to `"off"` to check only the upper limit.

### Effect UI

`effect()` includes [four Effect UI rules](docs/rules/effect-ui.md). They
recognize Effect UI imports and use `tsrs` for component definitions and
element builders from other files. No separate UI package is needed.

- Give a stateless component a `Schema.Null` model and return `null` from `init`.
- Render optional children with `visible && child`. Use a boolean condition.
- Leave a blank line between update handlers. `oxlint --fix` inserts one
  between consecutive lines when there are no intervening comments.
- Name yielded test harnesses `story`, `scene` or `play`. A prefix such as
  `guestScene` distinguishes multiple harnesses of the same kind.

Use `effect({ ui: false })` to disable just this group.

For a faster local run, set `DAHALEEZ_TYPE_AWARE=0`. The custom rules then
skip type information and check syntax only.

## Effect operation policies

`effect({ retryBoundaries: ["src/adapters/retry.ts"] })` permits raw retries only in that adapter. The count or duration check still runs there. Keep idempotency and per-attempt accounting in the adapter. The cache rule follows local constants and static object spreads. Review policies assembled at runtime.

Use `Module.NameError` or `@scope/NameError` for new Schema errors. Preserve a wire contract with a file-specific override such as `"@dahaleez/effect/namespaced-errors": ["error", { "legacy": ["ExistingError"] }]`. In CI, call `assertUniqueErrorTags(files)` from `dahaleez-oxlint-config/effect` with iterable `[path, source]` pairs for one deployable project at a time. It checks module-level literal Schema error declarations across files. Per-file rules cannot share reliable state across lint workers.

The recovery rule allows direct schema validation and optional tracing spans. Use `Effect.result` to inspect failures or catch the specific missing-record tag. Projects migrating incrementally can select `{ "absenceOnly": true }` on `no-swallowed-failure` to check optional reads and missing-value fallbacks independently of ignored finalizers and placeholder checks.

## Change a rule

Your own `rules` win over the entry's:

```ts
export default defineConfig({
  extends: [typescript()],
  env: typescript().env,
  rules: {
    "@dahaleez/typescript/no-module-mocking": "error",
    "@dahaleez/typescript/require-readable-spacing": ["error", { scope: "top-level" }],
  },
})
```

The example opts into banning whole-module mocks and limits blank-line
checks to the module body. By default, spacing checks also run inside blocks.
Run `oxlint --fix` to insert missing blank lines.

To change a rule for some files only, add an `overrides` entry. For example,
`no-console` applies everywhere, so allow it in scripts:

```ts
export default defineConfig({
  extends: [typescript()],
  env: typescript().env,
  overrides: [{ files: ["scripts/**"], rules: { "eslint/no-console": "off" } }],
})
```

In a monorepo, a nested `oxlint.config.ts` replaces the one above it. Each
workspace config needs its own `extends`.

## Formatter

Install `oxfmt` and create `oxfmt.config.ts`:

```ts
import { fmt } from "dahaleez-oxlint-config/fmt"

export default fmt()
```

It formats with 80 columns, two spaces, double quotes, no semicolons and
sorted imports. To sort Tailwind classes too, pass your stylesheet:

```ts
fmt({ tailwind: { stylesheet: "./src/styles.css" } })
```

## tsconfig

```jsonc
{ "extends": "dahaleez-oxlint-config/tsconfig/react" }
```

| Preset | Use it for |
| --- | --- |
| `dahaleez-oxlint-config/tsconfig` | The strict base the others extend |
| `dahaleez-oxlint-config/tsconfig/node` | Node apps |
| `dahaleez-oxlint-config/tsconfig/library` | Published packages. Exports need written types. |
| `dahaleez-oxlint-config/tsconfig/bundler` | Apps that a bundler builds |
| `dahaleez-oxlint-config/tsconfig/react` | React apps |
| `dahaleez-oxlint-config/tsconfig/effect` | Effect language service settings. Add after your existing preset. |

### Effect compiler diagnostics

The `effect()` entry configures Oxlint. To check Effect types in your editor
and CI as well, add the Effect preset to your project's `tsconfig.json`.
Keep your existing Node, React, library or bundler preset first.

```json
{
  "extends": [
    "dahaleez-oxlint-config/tsconfig/node",
    "dahaleez-oxlint-config/tsconfig/effect"
  ]
}
```

The preset only sets `compilerOptions.plugins`. TypeScript replaces plugin
arrays when configs extend one another. If you already use other plugins,
copy the [Effect plugin object](tsconfig/effect.json) to the end of your
existing array instead.

For TypeScript 7, install the Effect compiler wrapper and run it in your
CI typecheck step. This uses the language service built into the wrapper
and leaves the installed compilers untouched.

```sh
pnpm add -D @effect/tsgo
pnpm exec effect-tsgo tsrs --noEmit -p tsconfig.json
```

Use `effect-tsgo tsc --noEmit -p tsconfig.json` for the TypeScript compiler.
Check the [supported versions](https://github.com/Effect-TS/tsgo#supported-package-versions)
when upgrading. The wrapper can fall back to a different bundled compiler.
For editors that accept a language server command, use
`effect-tsgo tsc --lsp --stdio` as the TypeScript server.

For TypeScript 6, install `@effect/language-service`, select the workspace
TypeScript version in your editor and run
`pnpm exec effect-language-service diagnostics --project tsconfig.json --strict`
alongside your regular typecheck.

Effect errors and warnings fail the check. Suggestions are advisory.
The preset promotes cases such as an `unknown` error channel, returning
a nested Effect from a generator and merging interdependent layers to
errors. Available diagnostics depend on the compiler version.

## Move an existing project

1. Add the config, and set every rule that fails to `"off"`. Commit.
2. Turn one rule back on, fix what it reports, and commit. Repeat.

The package includes a
[migration skill](skills/migrate-to-dahaleez/SKILL.md) that walks a coding
agent through these steps.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT
