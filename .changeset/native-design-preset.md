---
"dahaleez-oxlint-config": minor
---

Add `design()` for JSX and Effect UI with 54 Oxlint checks enabled by default. Validate classes against local CSS themes, suggest semantic colors and scale utilities, and catch opaque styling, raw SVG paints and unsupported component overrides. Configure component composition, styling permissions, token families, motion limits and workspace scope. Check responsive layouts, accessible names, interaction states and imported local stylesheets.

Protect component selectors in global CSS and check registration of public components. Reject attempts to lower protected design rules. A trusted CI baseline can also protect lint configuration, scripts and ignore files.

Prefer Temporal for native date construction, parsing and types. Check runtime date library imports in the TypeScript, React and Effect presets. Keep clock reads under Effect control in Effect code.
