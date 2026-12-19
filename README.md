# dahaleez-oxlint-config

Strict [Oxlint](https://oxc.rs/docs/guide/usage/linter) presets for TypeScript,
React, and Effect 4. Oxlint reports lint and type errors in one run.

## Get started

Use Node.js 22.18 or later. Start in your project root.

1. Install the presets, Oxlint, and `tsrs` for type checking.

   ```sh
   pnpm add -D dahaleez-oxlint-config oxlint tsrs@^7.1.0
   ```

2. Create `oxlint.config.ts`.

   ```ts
   import { typescript } from "dahaleez-oxlint-config/typescript"

   export default typescript()
   ```

   For [React](docs/presets.md#react), [Effect 4](docs/presets.md#effect-4), or
   [React with Effect](docs/presets.md#react-with-effect-4), copy the matching
   config instead. Each includes the TypeScript rules.

3. Check that `.gitignore` includes `node_modules/` so Oxlint skips dependencies.
   Then run Oxlint.

   ```sh
   pnpm exec oxlint
   ```

## Guides and examples

- [Adopt the rules in an existing project](docs/configuration.md#adopt-the-rules-gradually)
- [Configure checks for Vitest, XState, and other libraries](docs/presets.md#library-checks)
- [Change a rule or limit it to certain files](docs/configuration.md)
- [Fix common lint errors](docs/rule-examples.md) or [look up a rule](docs/README.md)
- [Check UI design](docs/design.md) or [find untranslated text in React](docs/rules/i18n.md)
- [Set up Oxfmt](docs/tooling.md#format-code-with-oxfmt) or [choose a TypeScript config](docs/tooling.md#choose-a-typescript-config)

[Contributing](CONTRIBUTING.md) · [MIT license](LICENSE)
