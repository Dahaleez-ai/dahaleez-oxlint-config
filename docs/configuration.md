# Change Oxlint rules

To change individual rules, extend your [preset](presets.md) in
`oxlint.config.ts`. Put project-wide changes in `rules` and exceptions for
specific files in `overrides`.

## Change a rule for the whole project

This example bans whole-module mocks and checks blank lines only at the
top level of a file. By default, the spacing rule also checks inside blocks.

```ts
import { typescript } from "dahaleez-oxlint-config/typescript"
import { defineConfig } from "oxlint"

const preset = typescript()

export default defineConfig({
  extends: [preset],
  env: preset.env,
  rules: {
    "@dahaleez/typescript/no-module-mocking": "error",
    "@dahaleez/typescript/require-readable-spacing": [
      "error",
      { scope: "top-level" },
    ],
  },
})
```

Keep `env` at the top level. Oxlint ignores `env` inside `extends`, so it
can flag globals such as `process` as undefined in JavaScript files.

Find the rule ID and its options in the [rule reference](README.md).
For example, Oxlint prints `@dahaleez/typescript(no-array-sort)`.
Use `"@dahaleez/typescript/no-array-sort"` in the config.

## Allow console output only in scripts

Add `overrides` to the config. Oxlint still reports `console.log` outside
the `scripts` directory.

```ts
import { typescript } from "dahaleez-oxlint-config/typescript"
import { defineConfig } from "oxlint"

const preset = typescript()

export default defineConfig({
  extends: [preset],
  env: preset.env,
  overrides: [{ files: ["scripts/**"], rules: { "eslint/no-console": "off" } }],
})
```

The presets already make some exceptions for tests, config files,
declaration files, and JavaScript. See the overrides for
[TypeScript](entries/typescript.md#overrides), [React](entries/react.md#overrides),
and [Effect](entries/effect.md#overrides).

## Allow one exception

For a single line, name the rule and give a reason after `--`. The reason
needs at least 12 characters, excluding spaces.

```ts
// oxlint-disable-next-line eslint/no-console -- The CLI prints its version to stdout.
console.log("1.0.0")
```

Remove the directive when the line no longer needs it. Oxlint reports
unused directives as errors.

## Adjust type checking

Oxlint uses the `tsrs-lint` binary that comes with `tsrs`. It reports
TypeScript errors in the files you lint. Keep your project-wide type check
for other files and [Effect diagnostics](tooling.md#enable-effect-compiler-diagnostics).

To change what Oxlint checks, choose one of these settings.

- If you run the TypeScript compiler separately, pass `typeCheck: false`
  to the preset, as in `react({ typeCheck: false })`. Lint rules can still
  use type information.
- To run the custom rules without type information for one local check,
  run `DAHALEEZ_TYPE_AWARE=0 pnpm exec oxlint`. This leaves Oxlint's
  compiler checks on.

For a faster local type check, run `pnpm exec tsrs --fast --noEmit`.
Fast mode uses extra caches and can change the results. Keep the default
settings in CI. For editor setup, see
[Use tsrs in your editor](https://oxc.rs/docs/guide/usage/typechecker.html#use-tsrs-in-your-editor).

## Adopt the rules gradually

If the first run reports more errors than you can fix at once, start with
a passing lint run and enable one rule at a time.

1. [Choose a preset](presets.md) and run `pnpm exec oxlint`.
2. In the [`rules` section](#change-a-rule-for-the-whole-project), set each
   rule you want to defer to `"off"`. Fix TypeScript errors such as
   `TS2322` separately. If you need to defer them too,
   [set `typeCheck: false`](#adjust-type-checking) until you've fixed them.
3. Run your lint, type check, and test commands. Commit the config once
   they pass.
4. Remove one `"off"` entry. Run `pnpm exec oxlint --fix` and review the
   changes. Fix any remaining errors for that rule.
5. Run the checks again. Commit the fixes with the config change.
   Repeat for each rule you deferred.

For a coding agent, use the [migration skill](../skills/migrate-to-dahaleez/SKILL.md).
To check config changes against a trusted Git revision, see
[Protect the lint configuration](design.md#protect-the-lint-configuration).
