import { defineManifest } from "../../lib/compose.ts"
import type { ModuleManifest } from "../../lib/types.ts"

export const designManifest: ModuleManifest<
  | "use-tokens"
  | "no-static-styles"
  | "no-viewport-width"
  | "require-motion-preference"
  | "require-visible-focus"
  | "component-contracts"
> = defineManifest({
  name: "@dahaleez/design",
  plugin: new URL("./plugin.js", import.meta.url).href,
  enabledWhen:
    "always on, with component contracts enabled by project configuration",
  rules: {
    "use-tokens": {},
    "no-static-styles": {},
    "no-viewport-width": {},
    "require-motion-preference": {},
    "require-visible-focus": {},
    "component-contracts": { defaultOff: true },
  },
})
