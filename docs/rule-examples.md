# Fix common lint errors

Run `pnpm exec oxlint --fix` to apply automatic fixes, such as missing
blank lines. Review the changes, then run `pnpm exec oxlint` again.
The [rule reference](README.md) lists which rules have automatic fixes.

## Keep the original array

`sort()` and `reverse()` change the array for every caller that shares it.
On ES2023 or later, save the copy that `toSorted()` or `toReversed()` returns.

| Oxlint reports | Use |
| --- | --- |
| `const ranked = scores.sort((a, b) => b - a)` | `const ranked = scores.toSorted((a, b) => b - a)` |
| `const newest = posts.reverse()` | `const newest = posts.toReversed()` |

The rules allow Effect's immutable array helpers. With type information,
they distinguish arrays and tuples from custom collections. Without types,
they check the method name.

For `no-redundant-array-arguments`, use `items.flat()` to flatten one level.
To remove all items starting at `i`, use `items.splice(i)`. It has the same
effect as `items.splice(i, items.length)` or `items.splice(i, Infinity)`.
Without types, this rule checks only array literals.

## Type callbacks and capture loop values

If `typescript/method-signature-style` flags `onSave(id: string): void`,
use a function property such as `readonly onSave: (id: string) => void`.
This lets `strictFunctionTypes` check the parameter type. Declaration
files can keep method overloads.

`eslint/no-loop-func` flags callbacks that read a variable the loop
reassigns. In this example, `queueMicrotask(() => sendAttempt(attempt))`
would send `3` every time. Save the current value on each iteration to
send `0`, `1`, and `2`.

```ts
let attempt = 0

while (attempt < 3) {
  const current = attempt

  queueMicrotask(() => sendAttempt(current))
  attempt += 1
}
```

The rule also checks synchronous callbacks. A `for (const order of orders)`
loop already gives each iteration its own `order`.

## Explain a business decision

By default, `no-comments` allows one line for a business rule the code
can't explain.

```ts
// business-decision: Merchant contracts cap refunds at 30 days.
export const refundWindowDays = 30
```

Use at least 10 characters after `business-decision:`. Keep the whole
comment body, including the marker, within 120 characters. Tool directives
are allowed. [Give each lint suppression a reason](configuration.md#allow-one-exception).

To allow JSDoc on declarations, pass `jsdoc: true` to `typescript()`,
`react()`, or `effect()`. Oxlint checks access tags, property names,
`@implements`, and missing names on `@param` and `@property`. Custom tags
such as `@category` and `@typeParam` still work.

To keep `// why:` and `// what:` comments, set `allowTechnical: true` on
`no-comments`. A rule override replaces all options, so include
`jsdoc: "allow"` if you also want JSDoc.

```ts
import { typescript } from "dahaleez-oxlint-config/typescript"
import { defineConfig } from "oxlint"

const preset = typescript({ jsdoc: true })

export default defineConfig({
  extends: [preset],
  env: preset.env,
  rules: {
    "@dahaleez/typescript/no-comments": [
      "error",
      { allowTechnical: true, jsdoc: "allow" },
    ],
  },
})
```

To require a reason above each React effect, enable
[`@dahaleez/react/require-effect-reason`](rules/react.md#dahaleezreactrequire-effect-reason).

## Use Temporal for dates and times

Choose a type that matches the input. If your runtime lacks Temporal,
install a polyfill. The preset doesn't install one.

| Input | Example |
| --- | --- |
| Calendar date | `Temporal.PlainDate.from("2026-12-01")` |
| Timestamp with an offset | `Temporal.Instant.from("2026-12-01T09:00:00+03:00")` |
| Milliseconds since the Unix epoch | `Temporal.Instant.fromEpochMilliseconds(ms)` |

`prefer-temporal` flags `Date` calls, constructors, `Date.parse`,
`Date.UTC`, type references, and `instanceof Date`. If an API expects a
`Date`, you can pass `new Date(instant.epochMilliseconds)`. The rule allows
`Date.now()` by default. In Effect code, use `Clock` or `DateTime` so tests
can control time.

`prefer-temporal-over-libraries` checks runtime imports, re-exports,
dynamic imports, and global `require` calls. It skips type-only imports.
The default list covers `moment`, `moment-timezone`, `dayjs`, `date-fns`,
`date-fns-tz`, `@date-fns/*`, `luxon`, `spacetime`, `timeago.js`, and their
subpaths.

To change the list, set `libraries`. For an exception, set `allow`.
For example, add these entries to [`rules`](configuration.md) to allow the
date-fns locales and flag `Date.now()`.

```json
{
  "@dahaleez/typescript/prefer-temporal": ["error", { "allowDateNow": false }],
  "@dahaleez/typescript/prefer-temporal-over-libraries": [
    "error",
    { "allow": ["date-fns/locale"] }
  ]
}
```

## Reduce function complexity

Both limits default to 20 per function. A score of 21 triggers an error.

- `@dahaleez/typescript/max-cognitive-complexity` starts at zero. Nested
  branches cost more than top-level branches. The error lists up to three
  parts of the function that add the most points.
- `eslint/complexity` starts at one. Each decision adds one point,
  regardless of nesting.

For example, a draft is ready to publish when all three flags are true.
You can check the flags in one expression.

```ts
interface Draft {
  readonly ready: boolean
  readonly reviewed: boolean
  readonly approved: boolean
}

export const canPublish = (draft: Draft): boolean =>
  draft.ready && draft.reviewed && draft.approved
```

| Code for the same check | Cognitive score | Cyclomatic score |
| --- | ---: | ---: |
| Three nested `if` statements | 6 | 4 |
| Three early returns | 3 | 4 |
| One chain of two `&&` operators | 1 | 3 |

Each Effect generator and callback gets its own score. Two nested `if`
statements in `Effect.gen` or an `Effect.match` handler score 3 on both
measures. `yield*`, `Effect.match`, and `Effect.catchTag` add no points
on their own.

To change the limits, use `typescript({ complexity: { cognitive: 15, cyclomatic: 10 } })`.
The same options work with `react()` and `effect()`. Set either limit to
`false` to turn off that check.

## Wait for a Vitest operation to finish

Await the operation that triggers the call before you check the spy.
The [Vitest rules](rules/vitest.md) allow an empty `vi.fn()` and a
`vi.spyOn()` that calls the real implementation. They flag mocks that
replace the implementation, including `Layer.mock`.

```ts
const send = vi.spyOn(mailer, "send")

await submitOrder(order)

expect(send).toHaveBeenCalledOnce()
```

Remove fixed waits, retries, and `flakyTest`. Avoid polling spy history
or request counts. To tell `no-unsignaled-poll` which variables record
calls, replace its default list with `recorderNames`.

By default, `no-flake-masking` reports timeouts above 10,000 ms.
`no-flake-masking-timeout` reports other explicit timeouts, including
computed values. To change the threshold to five seconds, add both entries
to [`rules`](configuration.md). Keep the values equal so each timeout
produces one error.

```json
{
  "@dahaleez/vitest/no-flake-masking": ["error", { "maxTimeoutMs": 5000 }],
  "@dahaleez/vitest/no-flake-masking-timeout": [
    "error",
    { "coveredAboveMs": 5000 }
  ]
}
```

To enforce only the upper limit on timeouts, set
`@dahaleez/vitest/no-flake-masking-timeout` to `"off"`.

## Handle Effect failures

To limit retries to one adapter, use
`effect({ retryBoundaries: ["src/adapters/retry.ts"] })`. Limit the number
of attempts or the total duration even in that file. Check that repeating
the operation is safe and account for each attempt.

Set an explicit `timeToLive` and a finite `capacity` for caches. The
[cache rule](rules/effect.md#dahaleezeffectcache-policy) follows local
constants and static object spreads. Review settings built at runtime.

Use `Effect.result` to inspect failures. If a missing record is expected,
catch that specific tag so an outage still reaches the caller. The
`no-swallowed-failure` rule allows direct schema validation and optional
tracing spans. To check only for failures treated as missing values during
migration, pass `{ absenceOnly: true }` to the rule.

### Keep error tags unique

Give new `Schema.TaggedError` classes a tag such as `Orders.MissingError`
or `@orders/MissingError`. If clients depend on an old tag, keep it in a
[file-specific override](configuration.md#allow-console-output-only-in-scripts).
For example, put this entry in the override's `rules` object.

```json
{
  "@dahaleez/effect/namespaced-errors": [
    "error",
    { "legacy": ["ExistingError"] }
  ]
}
```

To catch duplicate tags across files in CI, import `assertUniqueErrorTags`
from `dahaleez-oxlint-config/effect`. Call `assertUniqueErrorTags(files)` once
per deployable project. Pass an iterable of `[path, source]` pairs.
The check compares literal tags on module-level Schema error declarations.
Per-file rules can't compare tags across Oxlint workers.

## Fix Effect UI checks

The [Effect UI rules](rules/effect-ui.md) run with `effect()`. They use
`tsrs` to recognize components and element builders in other files.

- For a stateless component, use `Schema.Null` and return `null` from `init`.
- For an optional child, use `visible && child` with a boolean condition.
- Leave a blank line between update handlers. `pnpm exec oxlint --fix`
  inserts one when adjacent handlers have no comments between them.
- Name a test harness `story`, `scene`, or `play`. To distinguish two
  scenes, use names such as `guestScene` and `adminScene`.
