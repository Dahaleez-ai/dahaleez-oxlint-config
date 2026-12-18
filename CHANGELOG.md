# dahaleez-oxlint-config

## 0.11.1

### Patch Changes

- 5867b6e: Recommend stable tsrs 7.1 for new installations and migrations. The existing presets enable type-aware lint rules and TypeScript diagnostics in the same Oxlint run. Existing compatible peer versions remain supported.

## 0.11.0

### Minor Changes

- 3fc20ad: Add the standalone `xstate()` preset and detect XState 6 in the TypeScript,
  React and Effect presets. Its 13 errors support `setupEffect`, transition
  rejections, machine contracts, purity, actor lifecycle and eventless cycles.
  Use `xstate: false` to exclude a legacy v5 workspace from automatic detection.
- eabaf66: Add 32 design checks and strengthen keyboard focus checks for Tailwind 4.
  The checks run as errors and cover JSX, Effect UI, Motion, component
  contracts, accessibility, layout and theme-based text contrast.
- f3c9480: Support positional state in Effect UI builders and named non-icon companions
  in icon slots. Preserve parent checks for mapped children and detect missing
  parts alongside declared optional children.
- 689ae43: Enforce explicit cache lifetimes, qualified error tags, retry placement and truthful optional reads in the Effect preset. Preserve tag namespaces when checking class names. Add a project-wide duplicate tag check and extend bounded retries to retryOrElse.

## 0.10.0

### Minor Changes

- aa27c90: Check separated accessors, ambiguous regex and string literals, empty import attributes, deprecated Buffer construction in JavaScript and Vitest matcher aliases. Add `@dahaleez/typescript/no-redundant-array-arguments` for redundant `flat` depths and `splice` counts. Custom collections and insertions are preserved.
  
  Pass `{ jsdoc: true }` to the TypeScript, React or Effect preset to allow declaration JSDoc and validate five aspects of existing tags. Custom tags remain supported.
  
  Update the config's toolchain to Oxlint and @oxlint/plugins 1.98.0, Oxfmt 0.83.0 and tsrs 7.1.0-rc.4. Existing compatible peer ranges remain supported.

## 0.9.0

### Minor Changes

- 54309bf: Enable 17 native checks and a typed array reversal rule in `typescript()`, `react()` and `effect()`. The checks cover loop exits and captures, callback signatures, option defaults, JSON responses, explicit precision and separators, class list toggling, and collection initialization.
  
  Use function properties for callback signatures outside declaration files. Under `strictFunctionTypes`, converting a method may reveal an incompatible handler. Snapshot changing values before closing over them in loops, including synchronous callbacks.
  
  Use the returned copy from `toReversed()` and `toSorted()` on ES2023 runtimes. Both checks recognize statically named bracket calls and exempt immutable Effect helpers. Array checks now include tuples and generic array constraints when type information is available.

## 0.8.0

### Minor Changes

- 55d2e3b: Add `design()` for JSX and Effect UI with 54 Oxlint checks enabled by default. Validate classes against local CSS themes, suggest semantic colors and scale utilities, and catch opaque styling, raw SVG paints and unsupported component overrides. Configure component composition, styling permissions, token families, motion limits and workspace scope. Check responsive layouts, accessible names, interaction states and imported local stylesheets.
  
  Protect component selectors in global CSS and check registration of public components. Reject attempts to lower protected design rules. A trusted CI baseline can also protect lint configuration, scripts and ignore files.
  
  Prefer Temporal for native date construction, parsing and types. Check runtime date library imports in the TypeScript, React and Effect presets. Keep clock reads under Effect control in Effect code.

## 0.7.0

### Minor Changes

- 26f751f: Enable cyclomatic complexity alongside cognitive complexity in all presets.
  Each limit defaults to 20. Use `complexity: { cognitive: 15, cyclomatic: 10 }`
  to adjust them independently or set either to `false` to disable it.
  
  Cognitive complexity now reports the largest contributing lines, counts
  labeled jumps and boolean operator changes, and skips generated files.
  Function parameters and class initializers no longer add to the enclosing
  function's score.

## 0.6.0

### Minor Changes

- a1291fb: Enable four Effect UI rules in `effect()` for stateless models, optional
  children, update handler spacing and test harness names. Run `oxlint --fix`
  to separate adjacent handler lines or use `effect({ ui: false })` to turn
  off the group.
- cdbd845: Report explicit Vitest timeouts and test doubles that replace real behavior
  as errors by default. Timeouts above 10,000 ms still produce a single error.
  Flag live Effect sleeps, `flakyTest` and polling of spy history or request
  counts. Enable the Vitest rules when a project declares either
  `@effect/vitest` or `vitest`.

## 0.5.0

### Minor Changes

- 098f5e9: Add an opt-in `dahaleez-oxlint-config/tsconfig/effect` preset for Effect
  language service diagnostics. Extend it after your existing tsconfig preset
  and run `effect-tsgo tsrs --noEmit` or `effect-tsgo tsc --noEmit` in CI.
  Existing Oxlint and TypeScript presets keep their defaults.

## 0.4.1

### Patch Changes

- 44c2f4d: Run all nine `@dahaleez/use-effect` rules through the same Oxlint plugin API as the other presets. Existing rule names and overrides still work. The rules recognize aliased React imports, ignore shadowed hooks and count state declarations independently of JSX reads.

## 0.4.0

### Minor Changes

- 1c8868a: Reserve prose comments for one-line `// business-decision:` explanations in all presets. Tool directives remain available. Set `allowTechnical: true` on `@dahaleez/typescript/no-comments` to keep the previous `// why:` and `// what:` style.
  
  Make `@dahaleez/react/require-effect-reason` opt-in so routine effects can stay comment-free.

## 0.3.0

### Minor Changes

- 2b5c373: Add eight checks to the presets. React checks listener cleanup and animation frame cancellation. The Query and Tailwind modules flag unstable query clients, rest destructuring of query results and dynamically assembled class names. Vitest flags retries, excessive timeouts and polling without a completion signal.
  
  All entries now require blank lines between logical blocks. Run `oxlint --fix` to insert them or set `scope` to `"top-level"` to check only the module body. Enable `@dahaleez/typescript/no-module-mocking` explicitly to forbid whole-module mocks.

## 0.2.0

### Minor Changes

- 9de320a: Enable five new rules in `effect()` for named Option and Result conversions, pipe style, generator bindings, array emptiness checks and filtering with Effect's Array helpers. The existing `no-raw-globals` rule now also flags calls to Node crypto's random byte and UUID generators and recommends `SecureRandom`.

## 0.1.1

### Patch Changes

- 170aa72: Remove an unused internal type helper from the published build.

## 0.1.0

First release.

- Entries `dahaleez-oxlint-config/typescript`, `/react` and `/effect`, each a
  complete oxlint config that composes with the others in any order. Every
  entry returns its `env`, which the root config copies
  (`env: react().env`) because oxlint does not read `env` through `extends`.
- Custom rule modules: `@dahaleez/typescript`, `@dahaleez/vitest`,
  `@dahaleez/react`, `@dahaleez/query`, `@dahaleez/tailwind`, `@dahaleez/i18n`
  and `@dahaleez/effect`, plus the vendored `@dahaleez/use-effect`. Library
  modules turn on when their library is a dependency.
- Type information for custom rules from tsrs, with a syntax-only fallback.
- Separate rule scopes for test files (`*.test`, `*.spec`, `*.integration`,
  `*.e2e`, `__tests__/`, `test/`, `tests/`, `e2e/`), config files, `.d.ts`
  files and JavaScript files.
- `dahaleez-oxlint-config/fmt` (oxfmt) and the `dahaleez-oxlint-config/tsconfig`
  presets: base, node, library, bundler and react.
- The `migrate-to-dahaleez` agent skill under `skills/`.
