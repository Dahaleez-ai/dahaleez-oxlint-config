# Design checks for JSX and Effect UI

`design()` enables 86 checks at error severity in your Oxlint config. It leaves the base
preset's environment, library detection and type checking in place.
No theme file, component catalog or Tailwind installation is required.

```ts
import { design } from "dahaleez-oxlint-config/design"
import { react } from "dahaleez-oxlint-config/react"
import { defineConfig } from "oxlint"

export default defineConfig({
  extends: [react(), design()],
  env: react().env,
})
```

For Effect UI, import `effect` from `dahaleez-oxlint-config/effect` and use
`extends: [effect(), design()]` with `env: effect().env`.

## What runs by default

The [84 design rules](rules/design.md) and the two [shared class checks](rules/tailwind.md)
are on. The latter keep their existing IDs so an element checked by React
and design receives one finding per rule. No other linter or executable
is needed. Rules that require project facts wait for those facts. For
example, a native button is a valid control until your policy declares a replacement.

| Area | What the preset looks for |
| --- | --- |
| Tokens and styles | Unknown utilities and variants, raw colors and SVG paints, numeric arbitrary utilities, unreadable or split classes, inline styles, physical side utilities and undefined variables in a known inventory. |
| Components | Disallowed imports, unapproved variants, parent and part relationships, restyling, icon sources, overlay unmounts, early exit content and missing placeholders under declared contracts. |
| Accessibility | Removed focus indicators, non-keyboard focus ring policies, icon glyphs, missing dialog names, and broken submit references in complete document trees. |
| Layout | Flex truncation, wrapped spacing, fixed dimensions, image distortion, nested radii, sticky grid alignment, scroll and overflow behavior, viewport units, and mobile text input sizing. |
| Styling and typography | Background fallbacks, repeated images, hover alternatives, numeric slots, Arabic and Latin tracking policies, and control cursor and text selection. |
| Motion | Reduced motion, transition budgets, transform origins, blur, and declared label, icon and interruptibility policies. |
| Referenced CSS | Root scrollbar gutters, hover guards, background images, theme declarations and custom property references. |

### Adjust the defaults

```ts
design({
  motion: { maxDurationMs: 400 },
  typography: { minMobileInputSize: 16 },
  maxBlurPx: 20,
  definedVariables: ["--external-ink"],
  off: ["no-viewport-width"],
})
```

The default transition limit is 300 ms. The blur limit is 20 px. Text
inputs should be at least 16 px on mobile. A control with a known target
below 24 px needs an expanded hit area. These calculations use conventional
utility scales and a 16 px rem. The hit area check cannot measure a browser.

Set `fixedTracks: true` for grids that must reserve empty tracks. This
selects auto-fill over auto-fit. Use `restrictApplicationStyling: true`
in a scope where all styling belongs in primitives. This rejects direct
styling of uncontracted elements, including recognized DOM mutations.
Use `publicModules: ["@app/ui", "@app/ui/icons"]` to restrict deeper
implementation imports while allowing those two public entry points.

## Check classes against the project theme

The preset includes a Tailwind v4 compiler. Oxlint starts it only when
there are utilities or SVG paints to check and a theme is available.
It looks up the directory tree from each source file to the working
directory for a CSS entry importing `tailwindcss`. Conventional names
include `tailwind.css`, `app.css`, `globals.css` and `styles.css`.
If the nearest directory has multiple entries, choose one explicitly.

```ts
design({
  tokens: {
    theme: "apps/web/src/app.css",
    stylesheets: ["apps/web/src/reader.css"],
    allow: ["copy-label"],
  },
})
```

Paths start at the Oxlint working directory. Set `tokens.stylesheets` for
global class selectors loaded elsewhere. Simple selectors in the theme
and local CSS imports are already recognized. Use `tokens.allow` for
intentional markers such as test hooks. Named groups and peers work by
default.

- `no-unknown-classes` checks whether the compiler generates CSS for a
  complete utility and its variants, including project utilities and
  custom variants. It can suggest `hover:flex-col` for `hover:flex-cols`.
- `use-tokens` uses the theme's spacing, text and radius values to suggest
  named replacements. For example, with `--spacing: 0.5rem`, it suggests
  `p-2` for `p-[16px]`, assuming a 16 px rem. Explicit replacements win.
- Raw palette colors, literal colors and SVG paints can get a nearby
  semantic utility from the theme. Color comparisons use OKLab and
  matching alpha. Review the meaning of the suggested color before
  changing the code. These suggestions never edit your files.

The compiler reads CSS imports and skips JavaScript plugins and config
modules. It reads up to 32 stylesheets, 256 KiB each and 1 MiB total.
It checks up to 4,096 distinct class names of at most 512 characters per
source file. An unusable explicit theme reports a configuration finding
on files with class candidates. Missing, ambiguous or unsupported automatic
themes defer compiler checks. Set `tokens.theme: false` to disable
compilation. Palette, arbitrary value and explicit policy checks still run.

## Accessibility and motion

The preset checks accessible names, keyboard reachability, live regions,
one-time codes, autocomplete, clipboard access and media controls. Native
control checks work in JSX and Effect UI. Keep live regions mounted and
update their text when the message changes.

```tsx
<p role="status">{saved && t("saved")}</p>
<input type="text" inputMode="numeric" autoComplete="one-time-code" />
<button className="focus-visible:ring-2" aria-label={t("close")}>
  <CloseIcon />
</button>
```

Tailwind 4 stores the outline style in a custom property. After
`outline-none`, a width such as `focus-visible:outline-2` needs a visible
style such as `focus-visible:outline-solid`. Transition checks catch
invalid property lists and changes to independent scale or translate
properties that a transform-only transition misses.

The Motion checks use imports from `motion/react` or `framer-motion`.
They cover repeated layout IDs, invisible controls, feature bundles,
manual pan handling and measured dimensions that animate themselves.
The component checks use `componentEntries` and `components` to inspect
direct exports for open-ended variant types and dropped class props.

## Check text contrast

`text-contrast` is an error for literal text with a resolvable, opaque
foreground and background in the same class group. It checks the base
theme and dark overrides. It uses the WCAG AA minimum of 4.5 to 1 for
explicit small sizes and 3 to 1 when large text is possible. It skips
ambiguous, transparent and dynamic colors. The CSS loader also understands
package root exports that supply a `style` condition.

Check rendered pages for inherited colors, images, gradients, translated
text and CSS outside the compiler's view. Use a keyboard and a screen
reader to verify focus and announcements.

## Keep classes and styles inspectable

`require-readable-classes` checks opaque class expressions and unresolved
component prop spreads. Use complete strings, a finite map, explicit props
or a forwarded `className`. The token checks also read static class values
in local variant recipes and their compound variants.

`no-static-styles` rejects inline style tags, opaque style objects and
ordinary inline declarations, including runtime values. Use a utility
such as `w-[var(--progress)]` with `style={{ "--progress": progress }}`
for values that must change at runtime. Raw colors in custom properties
and SVG paint attributes are checked too.

Keep exceptions narrow. The following example trusts an imported helper
by its exported name (including aliases), permits an extra forwarded prop
and allows only runtime widths and one literal paint.

```ts
design({
  classes: {
    allowHelpers: ["resolveClasses"],
    allowPassthrough: ["extraClasses"],
    allowComponentSpreads: false,
  },
  styles: { allowDynamicProperties: ["width"], allowColors: ["#ff1267"] },
})
```

An explicit `strict` setting on a component delegates class and spread
checks to that contract. For configured components imported directly
from a relative source, restyling messages can suggest public variants
connected to a local `cva` or `tv` definition. Inferred choices are
advisory. Explicit `variants` take precedence. Set `discoverVariants: false`
on the component to disable discovery. Dynamic recipes, re-exports and
unrelated definitions are skipped.


## Tell agents which utilities and components to use

The following example assumes the project exports `Action` and has
`bg-danger` and `text-caption` utilities. Substitute your own names.
Explicit mappings let agents use your preferred names even when no theme is available.

```ts
import { design } from "dahaleez-oxlint-config/design"
import type { DesignOptions } from "dahaleez-oxlint-config/design"
import { effect } from "dahaleez-oxlint-config/effect"
import { defineConfig } from "oxlint"

const policy = {
  files: ["apps/web/**", "packages/screens/**"],
  excludeFiles: ["apps/web/src/primitives/**"],
  tokens: {
    replace: { "bg-red-500": "bg-danger", "text-[13px]": "text-caption" },
    allow: ["border-[1px]"],
  },
  components: [
    {
      name: "Action",
      from: "@app/ui",
      replaces: ["button", { name: "Button", from: "@app/legacy" }],
      variants: { tone: ["primary", "quiet"], size: ["sm", "md"] },
    },
  ],
} satisfies DesignOptions

export default defineConfig({
  extends: [effect(), design(policy)],
  env: effect().env,
})
```

- `tokens.replace` maps a base utility to its replacement, even for a
  project-specific utility. For example, `hover:bg-red-500` gets a
  suggestion of `hover:bg-danger`. `tokens.allow` takes precedence and
  accepts either a base utility or an exact variant such as `md:w-[320px]`.
- `components` describes named exports. In this example, `<button>`,
  `h.button` and uses of the legacy import get the exact
  `import { Action } from "@app/ui"` suggestion. Aliases and namespace
  imports resolve through their bindings. A same-named local stays clean.
  Unused named imports of a replaced component are also reported. If you
  already configure `@dahaleez/react/prefer-design-system`, move overlapping
  replacements into one rule to avoid duplicate findings.
- `<Action tone="loud" />` and `Action(h, { tone: "loud" })` get the list
  of permitted tones. Explicit `class`, `className`, `*ClassName`, `style`
  and chained `.class()` or `.style()` overrides are reported by default.
  Set `allowRestyling: true` on a contract to permit overrides.
- `files` and `excludeFiles` use Oxlint globs. With neither set, the preset
  applies to every linted file. Exclude primitive definitions where raw
  elements or values are intentional. Other presets still run there.
- Use `off: ["no-viewport-width"]` to omit a check from this preset.
  Unscoped checks respect top-level Oxlint rule settings. Scoped checks
  use overrides, which take precedence over top-level rules. Both presets
  enable Effect UI support for the two shared Tailwind checks. If React independently enables a shared rule, omitting
  it from `design()` leaves React's setting in place.

## Composition and interaction contracts

```ts
const title = { name: "PanelTitle", from: "@app/ui" }
const panel = { name: "Panel", from: "@app/ui" }

design({
  components: [
    { ...panel, dialogTitle: title, persistent: true, retainOnExit: true },
    { ...title, parent: panel },
    {
      name: "Save",
      from: "@app/ui",
      allowClassGroups: ["placement"],
      allowUtilities: ["w-full"],
      forbidUtilities: ["z-*"],
      strict: true,
      maxDurationMs: 180,
    },
  ],
})
```

- `dialogTitle` permits an accessible label as an alternative to a title.
  Add `requiredParts: [title]` when a visible part must always appear.
  `parent` identifies the required ancestor by source and export name.
  `persistent` and `retainOnExit` protect the lifetime of a controlled
  overlay. `loadingPlaceholder` names the expected initial loading component.
- `strict` rejects unresolved prop spreads and opaque class or variant values.
  Use `allowClassGroups` for placement or layout. Placement covers margin,
  alignment, order, spans, positioning and stacking. Layout covers display,
  flex, grid, gaps and sizing. Utilities can be exact names or end in
  `*`. A forbidden utility wins. `allowStyle` controls inline style separately.
- Component policies include `focusVisible`, `minHitAreaPx`, `cursor`,
  `disableLabelSelection`, `customScrollbar`, `tabularNumerals` and
  `tracking: { latin: ["tracking-tight"], arabic: ["tracking-normal"] }`.
  Mark numeric slots with `data-numeric`. `iconOnly` and `icon` control
  glyphs and direct children. For example, use
  `icon: { sources: ["@app/icons"], sizes: [16, 20], slots: ["start"] }`.
- `triggerOrigin`, `interruptible`, `iconSwap` and `textSwap` describe
  component-specific motion behavior. A preference for reduced motion
  takes priority over decorative effects.
- `tokens.families` maps a utility prefix to the exhaustive list of named
  suffixes it permits, such as `{ "bg-brand": ["primary", "quiet"] }`.
  The longest prefix wins. Only close a family if its inventory is complete.

## Stateful Effect UI builders

For `Panel(h, state, options)`, set the zero-based position of the first
options argument in the root Oxlint config. The index is shared by class,
contract and composition checks. Use the import source and original export
name even when the local binding is aliased.

```ts
export default defineConfig({
  settings: { effectOptionsIndex: { "@app/ui": { Panel: 2 } } },
  extends: [design()],
})
```

This skips the state argument only for calls beginning with `h`. Unknown
options and chained styles still receive their normal checks. Components
returned from inline `map` and `flatMap` callbacks retain their owner.
Declare optional parts with `parent` so they do not hide missing siblings.

For non-icon children in an icon slot, set
`icon.companions` to exact import references such as
`[{ from: "@app/status", name: "Spinner" }]`. Other exports from that
module still need to satisfy the icon policy.

## Shared package policy

With no additional config file, the preset can read `dahaleez.design`
from the working directory's package.json when Oxlint loads the config.

```json
{
  "dahaleez": {
    "design": {
      "files": ["src/**"],
      "excludeFiles": ["src/primitives/**"],
      "publicModules": ["@app/ui"],
      "protectedRules": ["use-tokens"],
      "components": [{ "name": "Button", "from": "@app/ui", "replaces": ["button"] }]
    }
  }
}
```

The preset merges components by source and export. Explicit fields win,
variant groups merge by prop and explicit arrays replace inherited arrays.
Package declarations of `files`, `excludeFiles`, `publicModules`,
`componentEntries` and `globalCss` cannot be replaced by conflicting options.
Use explicit scoped configuration for workspaces with distinct policies.

### Register components and protect their styles

```ts
design({
  componentEntries: { "@app/ui": "src/ui/index.ts" },
  components: [{ from: "@app/ui", name: "Button" }],
  globalCss: {
    entries: ["src/styles.css"],
    protectedClasses: ["ui-button"],
    protectedAttributes: ["data-part"],
    allowFiles: ["src/ui/button.css"],
  },
})
```

- `registered-components` checks components used from `publicModules` in
  JSX and recognized Effect UI builders. It resolves aliases and namespace
  imports. Listing a module means its component catalog is exhaustive.
  References such as required parts and loading placeholders count as
  registrations. Unrelated imports and plain helper calls stay outside it.
- `componentEntries` also declares public modules. At config load it checks
  their local source even if the entry is excluded from ordinary linting.
  Use component-only entry points. Every capitalized value export and the
  default export needs a registration. Use explicit named exports instead
  of `export *` and mark type exports with `type`. The check parses up to
  256 KiB per entry without executing it. Private files outside those
  entries are outside this inventory.
- `no-global-component-styles` protects selectors using `[data-slot]` or
  `[data-component]` in referenced local CSS, including nested rules,
  layers and media queries. Add exact class names without the dot or
  attribute names without brackets. Ordinary classes and root theme
  variables remain available. Each allowed file is an exact path relative
  to the working directory. Its imported files need their own permission.
- For styles loaded outside JavaScript, list local files under
  `globalCss.entries`. The preset checks them at config load. An unreadable
  entry or a prohibited selector fails configuration. The usual CSS import
  and size limits apply. Files listed only in `tokens.stylesheets` provide
  class names for utility validation.

### Protect the lint configuration

In the package policy, set `protectedRules` to the short IDs you want to
lock. For example, protect `component-contracts`, `registered-components`,
`no-global-component-styles` and `use-tokens`. Declare any intended file
scope in the same policy. The preset rejects new exclusions, narrower
scopes, disabling a protected rule through `off` and overriding protected
component contracts. While protection is active, `no-weakened-lint` also
checks suppressions and literal severity reductions in linted
`oxlint.config.*` files, including overrides. Include the config in the
lint invocation even when the view checks are scoped.

For pull requests, CI can supply `DAHALEEZ_LINT_BASE` as a full trusted
base commit SHA available in the local Git checkout. All four lint presets
check the Git diff against that commit at config load. Changes to standard
Oxlint config or ignore files, `.gitignore`, package policy, or lint and
check scripts require separate review. This also flags intentional
tightening. Without the variable the preset runs no Git commands.

Keep the required CI job and base SHA outside editable project code.
The comparison covers tracked changes. It cannot guarantee that a removed
preset still runs, detect every computed override or inspect arbitrary
external scripts. Protect the CI workflow itself with repository controls.


## What the checks can see

```ts
import { Toggle } from "effect/ui/kit"
import { cn } from "#lib/cn"

const base = "inline-flex " + "text-[13px]"
function view(h, options) {
  h.button.class(cn(base, options.class))
  return Toggle<Msg>(h, { props: { pressed: false } }).class(cn(base, options.class))
}
```

The token check reports the literal in `base` once. It also checks JSX
class props, class and style bindings such as `cardClasses` and
`tubeStyles`, nested style maps, and `.attr("class", value)`. It follows
same-file constants, branches, arrays, class helper arguments and object
keys in class helpers. It skips ordinary copy and unrelated calls. The
readability rule separately reports class expressions it cannot resolve.

These are syntax checks. The HTML builder convention is `h.tag` on a
parameter or an ambient helper. Kit calls resolve through imports from
`effect/ui/kit` or its subpaths. The class reader can follow direct relative
imports of simple constants and literal maps. It skips unresolved imports,
computed runtime values and re-exports. It never executes the imported code.

The stylesheet rule follows local relative CSS imports and unconditional
CSS imports within them. It reports the origin and CSS location. It reads
up to 32 import attempts, 256 KiB per file, 1 MiB per module and 48 nesting
levels. Incomplete graphs defer unknown variable checks. Use
`definedVariables` to supplement a complete local theme with host-supplied
values. Without a CSS import, variable checks defer unless you set
`completeVariableInventory: true` to declare the list exhaustive. Incomplete
CSS imports always defer unknown-variable checks. This variable check skips unreferenced stylesheets and computed theme values.

The preset cannot verify actual contrast, rendered layout, animation
timing or keyboard behavior. Component rules can defer incomplete views,
unknown wrappers and portal content. Form ID checks require an inspectable
html or body tree. Check the rendered UI in both directions with keyboard
navigation and reduced motion enabled.
