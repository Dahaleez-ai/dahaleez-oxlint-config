# Set up formatting and TypeScript

These presets are optional. You can keep your current formatter and
`tsconfig.json` when you [set up Oxlint](../README.md#get-started).

## Format code with Oxfmt

1. Install [Oxfmt](https://oxc.rs/docs/guide/usage/formatter).

   ```sh
   pnpm add -D oxfmt
   ```

2. Create `oxfmt.config.ts` in your project root.

   ```ts
   import { fmt } from "dahaleez-oxlint-config/fmt"

   export default fmt()
   ```

3. Check formatting without changing any files.

   ```sh
   pnpm exec oxfmt --check
   ```

Run `pnpm exec oxfmt` to format the files. The preset sorts imports and
uses 80 columns, two spaces, double quotes, and no semicolons.

### Sort Tailwind classes

Pass the path to the stylesheet that imports Tailwind CSS 4.
This example also skips generated files.

```ts
import { fmt } from "dahaleez-oxlint-config/fmt"

export default fmt({
  tailwind: { stylesheet: "./src/styles.css" },
  ignorePatterns: ["src/generated/**"],
})
```

By default, Oxfmt also sorts classes in calls to `cn`, `cva`, and `clsx`.
Set `tailwind.functions` to replace that list.

## Choose a TypeScript config

Set `extends` in your project's `tsconfig.json`. For example, use this
config for a React app.

```json
{
  "extends": "dahaleez-oxlint-config/tsconfig/react"
}
```

| Project | Value for `extends` |
| --- | --- |
| Strict TypeScript with your own module settings | `dahaleez-oxlint-config/tsconfig` |
| Node.js app | `dahaleez-oxlint-config/tsconfig/node` |
| Published library with explicit types on exports | `dahaleez-oxlint-config/tsconfig/library` |
| App built with a bundler | `dahaleez-oxlint-config/tsconfig/bundler` |
| React app | `dahaleez-oxlint-config/tsconfig/react` |

The Node.js and library presets load Node.js types. If your project
doesn't have them, run `pnpm add -D @types/node`.

## Enable Effect compiler diagnostics

The `effect()` preset configures Oxlint. To check Effect types in your
editor and CI, add `dahaleez-oxlint-config/tsconfig/effect` after your
existing TypeScript preset.

If your config already lists compiler plugins, append the
[Effect plugin object](../tsconfig/effect.json) to `compilerOptions.plugins`.
TypeScript replaces the entire plugin list when you extend a config.

For a Node.js app with no other plugins, use this `tsconfig.json`.

```json
{
  "extends": [
    "dahaleez-oxlint-config/tsconfig/node",
    "dahaleez-oxlint-config/tsconfig/effect"
  ]
}
```

### TypeScript 7

Install the Effect compiler wrapper and run it in your CI type check.

```sh
pnpm add -D @effect/tsgo
pnpm exec effect-tsgo tsrs --noEmit -p tsconfig.json
```

For `tsc`, use `pnpm exec effect-tsgo tsc --noEmit -p tsconfig.json`.
If your editor accepts a language server command, set it to
`effect-tsgo tsc --lsp --stdio`.

Check the [supported compiler versions](https://github.com/Effect-TS/tsgo#supported-package-versions)
when you upgrade. The wrapper can fall back to a bundled compiler.

### TypeScript 6

Install the language service. Select the workspace TypeScript version
in your editor. Run the diagnostics alongside your usual type check.

```sh
pnpm add -D @effect/language-service
pnpm exec effect-language-service diagnostics --project tsconfig.json --strict
```

Effect errors and warnings fail the check. Suggestions don't. The preset
treats an `unknown` error channel, a nested Effect returned from a generator,
and a merge of interdependent layers as errors. Available diagnostics
depend on your compiler version.
