import { definePlugin } from "@oxlint/plugins"
import type { Plugin } from "@oxlint/plugins"

import type { RulesOf } from "../../lib/types.ts"
import { designManifest } from "./manifest.ts"
import { componentContracts } from "./rules/component-contracts.ts"
import { noStaticStyles } from "./rules/no-static-styles.ts"
import { noViewportWidth } from "./rules/no-viewport-width.ts"
import { requireMotionPreference } from "./rules/require-motion-preference.ts"
import { requireVisibleFocus } from "./rules/require-visible-focus.ts"
import { useTokens } from "./rules/use-tokens.ts"

const rules: RulesOf<typeof designManifest> = {
  "component-contracts": componentContracts,
  "no-static-styles": noStaticStyles,
  "no-viewport-width": noViewportWidth,
  "require-motion-preference": requireMotionPreference,
  "require-visible-focus": requireVisibleFocus,
  "use-tokens": useTokens,
}

const plugin: Plugin = definePlugin({
  meta: { name: designManifest.name },
  rules,
})

export default plugin
