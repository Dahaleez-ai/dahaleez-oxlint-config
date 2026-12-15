import { fileURLToPath } from "node:url"

import { composeModules } from "../lib/compose.ts"
import { checkLintBaseline } from "../lib/lint-baseline.ts"
import type { ModuleManifest, OxlintConfig, RuleMap } from "../lib/types.ts"
import { checkComponentEntries } from "../modules/design/internal/component-entries.ts"
import type { ComponentContract } from "../modules/design/internal/components.ts"
import { checkGlobalEntries } from "../modules/design/internal/global-css.ts"
import type { GlobalCss } from "../modules/design/internal/global-css.ts"
import {
  checkScope,
  mergeComponents,
  projectPolicy,
  validateOptions,
} from "../modules/design/internal/policy.ts"
import { designManifest } from "../modules/design/manifest.ts"
import type { DesignRule } from "../modules/design/manifest.ts"
import { tailwindManifest } from "../modules/tailwind/manifest.ts"

export type { ComponentContract, DesignRule }

export interface DesignTokens {
  /** Tailwind v4 CSS entry relative to the working directory. False skips compiler analysis. */
  readonly theme?: string | false
  /** Other project CSS files that define plain classes outside the theme. */
  readonly stylesheets?: ReadonlyArray<string>
  /** Exact utility names. A base utility also permits its variants. */
  readonly allow?: ReadonlyArray<string>
  /** Base utility to project utility, keeping variant prefixes. */
  readonly replace?: Readonly<Record<string, string>>
  /** Complete suffix lists for project-controlled utility families. */
  readonly families?: Readonly<Record<string, ReadonlyArray<string>>>
}

type SharedRule = "require-static-classes" | "use-logical-classes"

export interface DesignOptions {
  readonly files?: ReadonlyArray<string>
  readonly excludeFiles?: ReadonlyArray<string>
  readonly tokens?: DesignTokens
  readonly styles?: {
    readonly allowColors?: ReadonlyArray<string>
    readonly allowDynamicProperties?: ReadonlyArray<string>
  }
  readonly classes?: {
    readonly allowHelpers?: ReadonlyArray<string>
    readonly allowPassthrough?: ReadonlyArray<string>
    readonly allowComponentSpreads?: boolean
  }
  readonly components?: ReadonlyArray<ComponentContract>
  readonly globalCss?: GlobalCss
  readonly componentEntries?: Readonly<Record<string, string>>
  readonly publicModules?: ReadonlyArray<string>
  readonly restrictApplicationStyling?: boolean
  readonly motion?: { readonly maxDurationMs?: number }
  readonly typography?: { readonly minMobileInputSize?: number }
  readonly maxBlurPx?: number
  readonly definedVariables?: ReadonlyArray<string>
  /** Treat definedVariables as exhaustive in files without a CSS import. */
  readonly completeVariableInventory?: boolean
  readonly fixedTracks?: boolean
  /** Omit these checks from this preset. */
  readonly off?: ReadonlyArray<DesignRule | SharedRule>
}

export const DESIGN_MODULES: ReadonlyArray<ModuleManifest> = [designManifest]

const CONTRACT_RULES: ReadonlyArray<DesignRule> = [
  "exit-content",
  "icon-button-label",
  "icon-identity",
  "icon-swap",
  "interruptible-animation",
  "label-selection",
  "letter-spacing",
  "loading-placeholder",
  "min-hit-area",
  "no-icon-glyphs",
  "overlay-lifetime",
  "pointer-cursor",
  "require-custom-scrollbar",
  "require-focus-visible",
  "require-parent",
  "require-parts",
  "tabular-numerals",
  "text-swap",
  "transform-origin",
]

type SetRule = (
  name: DesignRule,
  value:
    | DesignTokens
    | ReadonlyArray<ComponentContract>
    | Readonly<
        Record<
          string,
          | string
          | number
          | boolean
          | ReadonlyArray<string>
          | ReadonlyArray<ComponentContract>
        >
      >
) => void

const configureStyling = (
  options: DesignOptions,
  components: ReadonlyArray<ComponentContract>,
  set: SetRule
): void => {
  if (options.tokens !== undefined) {
    set("use-tokens", options.tokens)
    set("text-contrast", options.tokens)
    set("no-unknown-classes", options.tokens)
  }
  if (options.styles !== undefined) {
    set("no-static-styles", options.styles)
  }
  const colors = options.styles?.allowColors
  const theme = options.tokens?.theme
  if (colors !== undefined || theme !== undefined) {
    const allowColors = colors ?? []
    set(
      "no-raw-svg-colors",
      theme === undefined ? { allowColors } : { allowColors, theme }
    )
  }
  if (components.length > 0 || options.classes !== undefined) {
    set("require-readable-classes", { components, ...options.classes })
  }
}

const configure = (
  options: DesignOptions,
  components: ReadonlyArray<ComponentContract>,
  rules: RuleMap
): void => {
  const set: SetRule = (name, value): void => {
    rules[`@dahaleez/design/${name}`] = ["error", value]
  }
  if (components.length > 0) {
    set("component-contracts", components)
    for (const id of CONTRACT_RULES) {
      set(id, { components })
    }
  }
  if (options.restrictApplicationStyling !== undefined) {
    set("application-styling", {
      components,
      restrictApplicationStyling: options.restrictApplicationStyling,
    })
  }
  if (components.length > 0 || options.motion?.maxDurationMs !== undefined) {
    set("animation-duration", { components, ...options.motion })
  }
  if (options.typography?.minMobileInputSize !== undefined) {
    set("input-font-size", { minPx: options.typography.minMobileInputSize })
  }
  if (options.maxBlurPx !== undefined) {
    set("max-blur", { maxPx: options.maxBlurPx })
  }
  if (options.fixedTracks !== undefined) {
    set("prefer-auto-fill", { fixedTracks: options.fixedTracks })
  }
  configureStyling(options, components, set)
  if (options.definedVariables !== undefined) {
    set("stylesheet-policy", { defined: options.definedVariables })
  }
  if (options.completeVariableInventory === true) {
    set("require-variable-fallback", {
      defined: options.definedVariables ?? [],
    })
  } else if (options.definedVariables !== undefined) {
    set("require-variable-fallback", { host: options.definedVariables })
  }
}

const configureOwnership = (
  options: DesignOptions,
  components: ReadonlyArray<ComponentContract>,
  rules: RuleMap
): void => {
  const entries = options.componentEntries ?? {}
  const publicModules = [
    ...new Set([...(options.publicModules ?? []), ...Object.keys(entries)]),
  ]
  if (components.length > 0 && Object.keys(entries).length > 0) {
    for (const name of ["closed-variants", "classname-passthrough"]) {
      rules[`@dahaleez/design/${name}`] = [
        "error",
        { components, componentEntries: entries },
      ]
    }
  }
  if (publicModules.length) {
    rules["@dahaleez/design/component-boundaries"] = [
      "error",
      { publicModules },
    ]
    rules["@dahaleez/design/registered-components"] = [
      "error",
      { publicModules, components },
    ]
    if (
      options.off?.includes("registered-components") !== true &&
      options.componentEntries
    ) {
      checkComponentEntries(process.cwd(), entries, components)
    }
  }
  if (
    options.globalCss &&
    options.off?.includes("no-global-component-styles") !== true
  ) {
    const { entries: css, ...settings } = options.globalCss
    if (css && css.length > 0) {
      checkGlobalEntries(process.cwd(), options.globalCss)
    }
    rules["@dahaleez/design/no-global-component-styles"] = ["error", settings]
  }
}

/** Add design checks without changing the host preset's plugins, environment or type checking. */
export const design = (options: DesignOptions = {}): OxlintConfig => {
  checkLintBaseline(process.cwd(), process.env["DAHALEEZ_LINT_BASE"])
  validateOptions(options)
  const policy = projectPolicy()
  checkScope(policy, options)
  const { jsPlugins, rules } = composeModules(DESIGN_MODULES, {})
  const components = mergeComponents(
    policy.components ?? [],
    options.components ?? []
  )
  configure(options, components, rules)
  configureOwnership(
    {
      ...options,
      ...policy,
    },
    components,
    rules
  )
  const guard: RuleMap = {}
  if (policy.protectedRules && policy.protectedRules.length > 0) {
    const protectedRules = policy.protectedRules.map((name) =>
      name === "require-static-classes" || name === "use-logical-classes"
        ? `@dahaleez/tailwind/${name}`
        : `@dahaleez/design/${name}`
    )
    guard["@dahaleez/design/no-weakened-lint"] = [
      "error",
      {
        protectedRules: [
          ...protectedRules,
          "@dahaleez/design/no-weakened-lint",
        ],
      },
    ]
    delete rules["@dahaleez/design/no-weakened-lint"]
  }
  const files = options.files ?? policy.files
  const excludeFiles = options.excludeFiles ?? policy.excludeFiles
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
  if (files === undefined && excludeFiles === undefined) {
    return { jsPlugins, rules: { ...rules, ...shared, ...guard } }
  }
  // why: A negative override would also disable React's own Tailwind rules outside this scope.
  return {
    jsPlugins,
    rules: guard,
    overrides: [
      {
        files: [...(files ?? ["**/*"])],
        excludeFiles: [...(excludeFiles ?? [])],
        rules: { ...rules, ...shared },
      },
    ],
  }
}
