# Choose an Oxlint preset

After [installation](../README.md#get-started), copy one example into
`oxlint.config.ts` in your project root. Oxlint's JSON config cannot import
the package.

## TypeScript

Use this preset for a TypeScript app or library.

```ts
import { typescript } from "dahaleez-oxlint-config/typescript"

export default typescript()
```

Both `react()` and `effect()` include these rules.

## React

Use this preset for a React web app. It includes browser globals, JSX
accessibility checks, and [React rules](rules/react.md).

```ts
import { react } from "dahaleez-oxlint-config/react"

export default react()
```

If you don't use React Compiler, export `react({ reactCompiler: false })`.
This turns on checks for new objects and functions created during render.

## Effect 4

Use this preset for [Effect code](rules/effect.md) and [Effect UI](rules/effect-ui.md).

```ts
import { effect } from "dahaleez-oxlint-config/effect"

export default effect()
```

By default, you can run Effects in `**/main.{ts,mts,cts,tsx}`, `**/bin/**`,
and `**/scripts/**`. If your app starts elsewhere, set `roots` to the files
that start it. This list replaces the defaults.

For example, this app starts in `src/server.ts`. Its framework expects
route handlers to return promises.

```ts
import { effect } from "dahaleez-oxlint-config/effect"

export default effect({
  roots: ["src/server.ts", "scripts/**"],
  promiseZones: ["src/routes/**"],
})
```

To skip only the Effect UI checks, pass `ui: false`. See the examples for
[retries, caching, and error handling](rule-examples.md#handle-effect-failures)
and [Effect UI](rule-examples.md#fix-effect-ui-checks).

To check Effect types in your editor and CI,
[enable Effect compiler diagnostics](tooling.md#enable-effect-compiler-diagnostics).

## React with Effect 4

Combine the default presets in `extends` in either order. The Effect rules check
Effect code, so you can use one config for the web app and the backend.
Copy `env` from the React preset so Oxlint recognizes browser globals such
as `window` in JavaScript files.

```ts
import { effect } from "dahaleez-oxlint-config/effect"
import { react } from "dahaleez-oxlint-config/react"
import { defineConfig } from "oxlint"

const web = react()

export default defineConfig({
  extends: [web, effect()],
  env: web.env,
})
```

Oxlint reads `env` only from the top-level config. When you export a single
preset directly, its `env` is already at the top level.

Set shared options on both presets so the second preset's defaults don't
override your settings. For example, to skip compiler errors, use
`react({ typeCheck: false })` and `effect({ typeCheck: false })`.

## Library checks

The presets look for dependencies in `package.json`, starting where you run
Oxlint and moving up to the Git root.

| Checks | Preset | Dependency | Option |
| --- | --- | --- | --- |
| [Vitest](rules/vitest.md) | All three | `vitest` or `@effect/vitest` | `vitest` |
| [XState 6](rules/xstate.md) | All three | `xstate` 6 or `@xstate/effect` without `xstate` | `xstate` |
| [TanStack Query](rules/query.md) | `react()` | `@tanstack/react-query` | `query` |
| [Tailwind CSS](rules/tailwind.md) | `react()` | `tailwindcss` | `tailwind` |
| [Translations](rules/i18n.md) | `react()` | i18next, Lingui, react-intl, use-intl, next-intl, or Paraglide | `i18n` |

Set an option to `true` or `false` to override detection. For example,
`react({ tailwind: true, i18n: false })` enables Tailwind checks and skips
translation checks.

### Configure a workspace

If only a workspace declares a dependency, run Oxlint from that workspace
or enable the checks in its config. For example, use `effect({ xstate: true })`
if the root can't detect XState 6.

A nested `oxlint.config.ts` replaces the parent config. Choose a preset in
each nested config. In a repo with XState 5 and 6, enable the XState 6
checks only in the workspaces that use version 6.

### Use XState 6 checks on their own

To check state machines without a TypeScript, React, or Effect preset,
export `xstate()`. You can also add `xstate()` to an existing `extends` array.

```ts
import { xstate } from "dahaleez-oxlint-config/xstate"

export default xstate()
```

The [XState rules](rules/xstate.md) follow imports and aliases from `xstate`
and `@xstate/effect`, including `setupEffect().createMachine()`. They check
transition results, queued actions, and unconditional cycles between sibling
states. Test dynamic targets and state maps built with spreads at runtime.
Keep `xstate-effect/no-inline-effect` for inline Effect logic.

## Add UI checks

To check classes and inline styles, copy the [design config](design.md).
It uses `defineConfig` to keep `env` at the top level. In `extends`, use
`[react(), design()]` or `[effect(), design()]`. The shared Tailwind
checks run only once.

To [find untranslated text](rules/i18n.md) even if React can't detect your
translation library, use `react({ i18n: true })`. This checks JSX text,
attributes, and toast messages.
