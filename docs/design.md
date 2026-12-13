# Design checks for JSX and Effect UI

`design()` adds seven checks to your Oxlint config. It leaves the base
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

| Rule | Example finding | Suggested change |
| --- | --- | --- |
| `use-tokens` | `bg-red-500`, `text-[#222]`, `px-[13px]` | Use a semantic color or scale utility from the project. |
| `no-static-styles` | `style={{ padding: 8, width }}` | Move fixed padding into a class. Keep the runtime width. |
| `no-viewport-width` | `w-screen` or `min-w-screen` | Fit the containing block with `w-full` or `min-w-full`. |
| `require-visible-focus` | `focus:outline-none` | Keep the outline or add a focus ring or outline width. |
| `require-motion-preference` | `animate-spin` or `scroll-smooth` | Add `motion-safe:` or a `motion-reduce:` fallback. |
| `require-static-classes` | `"p-" + size` | Choose between complete class names. |
| `use-logical-classes` | `ml-2 text-left` | Use `ms-2 text-start` so the UI mirrors in RTL. |

The first five rules and the opt-in `component-contracts` rule live in
[`@dahaleez/design`](rules/design.md). The last two reuse the
[`@dahaleez/tailwind`](rules/tailwind.md) IDs with `ui: true` for additional
builder coverage. Oxlint runs each ID once when React also enables it.
`design()` leaves `prefer-cn` to React.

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
  Scoped settings use an Oxlint override, which takes precedence over
  top-level rules. If React independently enables a shared rule, omitting
  it from `design()` leaves React's setting in place.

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
`effect/ui/kit` or its subpaths. The checks do not evaluate other modules,
spread props, runtime variant values, CSS variables or a compiled theme.
The token rule recognizes common palette utilities, literal CSS colors
and numeric arbitrary values on common utility families. It cannot prove
that a named utility exists. The focus and motion checks look for companion
classes in the same expression. They cannot establish which branches
render together, compute contrast, or verify the resulting layout or
motion. Test the rendered UI in both directions, with keyboard navigation
and reduced motion enabled.
