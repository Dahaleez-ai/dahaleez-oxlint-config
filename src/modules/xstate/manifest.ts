import { defineManifest } from "../../lib/compose.ts"
import type { ModuleManifest } from "../../lib/types.ts"

export const xstateManifest: ModuleManifest<
  | "enq-usage"
  | "entry-exit-action"
  | "invoke-usage"
  | "no-async-machine-function"
  | "no-impure-transition"
  | "no-infinite-loop"
  | "no-invalid-state-props"
  | "no-invalid-transition-props"
  | "no-ondone-outside-compound-state"
  | "no-v5-api"
  | "registry-key"
  | "spawn-usage"
  | "valid-transition-return"
> = defineManifest({
  name: "@dahaleez/xstate",
  plugin: new URL("./plugin.js", import.meta.url).href,
  packages: ["xstate", "@xstate/effect"],
  option: "xstate",
  enabledWhen: "auto-enabled for `xstate` v6 or `@xstate/effect`",
  rules: {
    "enq-usage": {},
    "entry-exit-action": {},
    "invoke-usage": {},
    "no-async-machine-function": {},
    "no-impure-transition": {},
    "no-infinite-loop": {},
    "no-invalid-state-props": {},
    "no-invalid-transition-props": {},
    "no-ondone-outside-compound-state": {},
    "no-v5-api": {},
    "registry-key": {},
    "spawn-usage": {},
    "valid-transition-return": {},
  },
})
