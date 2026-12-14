import { defineManifest } from "../../lib/compose.ts"
import type { ModuleManifest } from "../../lib/types.ts"

export type DesignRule =
  | "animation-duration"
  | "application-styling"
  | "component-boundaries"
  | "component-contracts"
  | "concentric-radius"
  | "contain-overlay-scroll"
  | "exit-content"
  | "form-ownership"
  | "icon-identity"
  | "icon-swap"
  | "input-font-size"
  | "interruptible-animation"
  | "label-selection"
  | "letter-spacing"
  | "loading-placeholder"
  | "max-blur"
  | "min-hit-area"
  | "no-forced-scrollbars"
  | "no-global-component-styles"
  | "no-icon-glyphs"
  | "no-raw-svg-colors"
  | "no-static-styles"
  | "no-static-viewport-height"
  | "no-stretched-sticky"
  | "no-unknown-classes"
  | "no-viewport-width"
  | "no-weakened-lint"
  | "overlay-lifetime"
  | "pointer-cursor"
  | "prefer-auto-fill"
  | "prefer-min-size"
  | "registered-components"
  | "require-background-fallback"
  | "require-background-repeat"
  | "require-custom-scrollbar"
  | "require-flex-min-size"
  | "require-focus-visible"
  | "require-hover-alternative"
  | "require-image-fit"
  | "require-motion-preference"
  | "require-parent"
  | "require-parts"
  | "require-readable-classes"
  | "require-scroll-padding"
  | "require-variable-fallback"
  | "require-visible-focus"
  | "require-wrap-gap"
  | "stylesheet-policy"
  | "tabular-numerals"
  | "text-swap"
  | "transform-origin"
  | "use-tokens"

export const designManifest: ModuleManifest<DesignRule> = defineManifest({
  name: "@dahaleez/design",
  plugin: new URL("./plugin.js", import.meta.url).href,
  enabledWhen:
    "enabled by design() unless excluded, with project contracts applied where declared",
  rules: {
    "animation-duration": {},
    "application-styling": {},
    "component-boundaries": {},
    "component-contracts": {},
    "concentric-radius": {},
    "contain-overlay-scroll": {},
    "exit-content": {},
    "form-ownership": {},
    "icon-identity": {},
    "icon-swap": {},
    "input-font-size": {},
    "interruptible-animation": {},
    "label-selection": {},
    "letter-spacing": {},
    "loading-placeholder": {},
    "max-blur": {},
    "min-hit-area": {},
    "no-forced-scrollbars": {},
    "no-global-component-styles": {},
    "no-icon-glyphs": {},
    "no-raw-svg-colors": {},
    "no-static-styles": {},
    "no-static-viewport-height": {},
    "no-stretched-sticky": {},
    "no-unknown-classes": {},
    "no-viewport-width": {},
    "no-weakened-lint": {},
    "overlay-lifetime": {},
    "pointer-cursor": {},
    "prefer-auto-fill": {},
    "prefer-min-size": {},
    "registered-components": {},
    "require-background-fallback": {},
    "require-background-repeat": {},
    "require-custom-scrollbar": {},
    "require-flex-min-size": {},
    "require-focus-visible": {},
    "require-hover-alternative": {},
    "require-image-fit": {},
    "require-motion-preference": {},
    "require-parent": {},
    "require-parts": {},
    "require-readable-classes": {},
    "require-scroll-padding": {},
    "require-variable-fallback": {},
    "require-visible-focus": {},
    "require-wrap-gap": {},
    "stylesheet-policy": {},
    "tabular-numerals": {},
    "text-swap": {},
    "transform-origin": {},
    "use-tokens": {},
  },
})
