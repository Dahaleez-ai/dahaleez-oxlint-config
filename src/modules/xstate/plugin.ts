import { definePlugin } from "@oxlint/plugins"
import type { Plugin } from "@oxlint/plugins"

import type { RulesOf } from "../../lib/types.ts"
import { xstateManifest } from "./manifest.ts"
import { enqUsage } from "./rules/enq-usage.ts"
import { entryExitAction } from "./rules/entry-exit-action.ts"
import { invokeUsage } from "./rules/invoke-usage.ts"
import { noAsyncMachineFunction } from "./rules/no-async-machine-function.ts"
import { noImpureTransition } from "./rules/no-impure-transition.ts"
import { noInfiniteLoop } from "./rules/no-infinite-loop.ts"
import { noInvalidStateProps } from "./rules/no-invalid-state-props.ts"
import { noInvalidTransitionProps } from "./rules/no-invalid-transition-props.ts"
import { noOndoneOutsideCompoundState } from "./rules/no-ondone-outside-compound-state.ts"
import { noV5Api } from "./rules/no-v5-api.ts"
import { registryKey } from "./rules/registry-key.ts"
import { spawnUsage } from "./rules/spawn-usage.ts"
import { validTransitionReturn } from "./rules/valid-transition-return.ts"

const rules: RulesOf<typeof xstateManifest> = {
  "enq-usage": enqUsage,
  "entry-exit-action": entryExitAction,
  "invoke-usage": invokeUsage,
  "no-async-machine-function": noAsyncMachineFunction,
  "no-impure-transition": noImpureTransition,
  "no-infinite-loop": noInfiniteLoop,
  "no-invalid-state-props": noInvalidStateProps,
  "no-invalid-transition-props": noInvalidTransitionProps,
  "no-ondone-outside-compound-state": noOndoneOutsideCompoundState,
  "no-v5-api": noV5Api,
  "registry-key": registryKey,
  "spawn-usage": spawnUsage,
  "valid-transition-return": validTransitionReturn,
}

const plugin: Plugin = definePlugin({
  meta: { name: xstateManifest.name },
  rules,
})

export default plugin
