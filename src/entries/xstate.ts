import { composeModules } from "../lib/compose.ts"
import { isEnabled, majorOf } from "../lib/detect.ts"
import type { OxlintConfig } from "../lib/types.ts"
import { xstateManifest } from "../modules/xstate/manifest.ts"

/** A standalone XState 6 preset for workspaces where the root has no machine dependencies. */
export const xstate = (): OxlintConfig => {
  const { jsPlugins, rules } = composeModules([xstateManifest], {
    xstate: true,
  })
  return { jsPlugins, rules }
}

/** Avoid enabling the v6 migration rules on v5 projects or unrecognized versions. */
export const usesXstate6 = (): boolean => {
  if (!isEnabled(undefined, xstateManifest.packages)) {
    return false
  }
  const major = majorOf("xstate")
  return (
    major === 6 ||
    (major === undefined &&
      isEnabled(undefined, ["@xstate/effect"]) &&
      !isEnabled(undefined, ["xstate"]))
  )
}
