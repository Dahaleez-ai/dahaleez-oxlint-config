# Design checks for JSX and Effect UI

`design()` enables 48 checks at error severity in your Oxlint config. It leaves the base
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

The [46 design rules](rules/design.md) and the two [shared class checks](rules/tailwind.md)
are on. The latter keep their existing IDs so an element checked by React
and design receives one finding per rule. No other linter or executable
is needed. Rules that require project facts wait for those facts. For
example, a native button is a valid control until your policy declares a replacement.

| Area | What the preset looks for |
| --- | --- |
| Tokens and styles | Raw palettes and color literals, numeric arbitrary utilities, split class names, fixed inline styles, physical side utilities and undefined variables in a known inventory. |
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

## Tell agents which utilities and components to use

The following example assumes the project exports `Action` and has
`bg-danger` and `text-caption` utilities. Substitute your own names.
Without those settings, the preset suggests a type of fix and leaves the
choice of utility and component to the project.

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

The preset merges components by source and export, applying explicit fields
last. Variant groups merge by prop, and explicit arrays replace inherited
arrays. A conflicting preset file scope or disabling a protected rule via
`off` fails configuration. This protects against accidental configuration
drift within the preset. Oxlint cannot detect its own removal, changes to
the package policy, downstream overrides or files outside its invocation.
For workspaces with distinct contracts, use explicit scoped configuration.

## What the checks can see

```ts
import { Toggle } from "effect/ui/kit"
import { cn } from "#lib/cn"

const base = "inline-flex " + "text-[13px]"
h.button.class(cn(base, options.class))
Toggle<Msg>(h, toggleOptions).class(cn(base, options.class))
```

The token check reports the literal in `base` once. It also checks JSX
class props, class and style bindings such as `cardClasses` and
`tubeStyles`, nested style maps, and `.attr("class", value)`. It follows
same-file constants, branches, arrays, class helper arguments and object
keys in class helpers. It skips ordinary copy, unrelated calls and dynamic
values it cannot resolve.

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
CSS imports always defer unknown-variable checks. Standalone, unreferenced
stylesheets and computed theme values remain outside this check.

The preset cannot verify actual contrast, rendered layout, animation
timing or keyboard behavior. Component rules can defer incomplete views,
unknown wrappers and portal content. Form ID checks require an inspectable
html or body tree. Check the rendered UI in both directions with keyboard
navigation and reduced motion enabled.
