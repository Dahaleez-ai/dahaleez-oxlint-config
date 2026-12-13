import { fileURLToPath } from "node:url"

import { composeModules } from "../lib/compose.ts"
import type { ModuleManifest, OxlintConfig, RuleMap } from "../lib/types.ts"
import type { ComponentContract } from "../modules/design/internal/components.ts"
import { designManifest } from "../modules/design/manifest.ts"
import { tailwindManifest } from "../modules/tailwind/manifest.ts"

export type { ComponentContract }

export interface DesignTokens {
  /** Exact utility names. A base utility also permits its variants. */
  readonly allow?: ReadonlyArray<string>
  /** Base utility to project utility, keeping variant prefixes. */
  readonly replace?: Readonly<Record<string, string>>
}

type SharedRule = "require-static-classes" | "use-logical-classes"

export interface DesignOptions {
  readonly files?: ReadonlyArray<string>
  /** Exclude files such as the definitions of shared primitives. */
  readonly excludeFiles?: ReadonlyArray<string>
  readonly tokens?: DesignTokens
  readonly components?: ReadonlyArray<ComponentContract>
  /** Omit these checks from this preset. */
  readonly off?: ReadonlyArray<keyof typeof designManifest.rules | SharedRule>
}

export const DESIGN_MODULES: ReadonlyArray<ModuleManifest> = [designManifest]

/** Add design checks without changing the host preset's plugins, environment or type checking. */
export const design = (options: DesignOptions = {}): OxlintConfig => {
  const { jsPlugins, rules } = composeModules(DESIGN_MODULES, {})
  if (options.tokens !== undefined) {
    rules["@dahaleez/design/use-tokens"] = ["error", options.tokens]
  }
  if ((options.components?.length ?? 0) > 0) {
    rules["@dahaleez/design/component-contracts"] = [
      "error",
      options.components,
    ]
  }
  const shared: RuleMap = {
    "@dahaleez/tailwind/require-static-classes": ["error", { ui: true }],
    "@dahaleez/tailwind/use-logical-classes": ["error", { ui: true }],
  }
  for (const name of options.off ?? []) {
    delete rules[`@dahaleez/design/${name}`]
    delete shared[`@dahaleez/tailwind/${name}`]
  }
  if (Object.keys(shared).length > 0) {
    jsPlugins.push(fileURLToPath(tailwindManifest.plugin))
  }
  const settings = { ...rules, ...shared }
  if (options.files === undefined && options.excludeFiles === undefined) {
    return { jsPlugins, rules: settings }
  }
  // why: A negative override would also disable React's own Tailwind rules outside this scope.
  return {
    jsPlugins,
    overrides: [
      {
        files: [...(options.files ?? ["**/*"])],
        excludeFiles: [...(options.excludeFiles ?? [])],
        rules: settings,
      },
    ],
  }
}
