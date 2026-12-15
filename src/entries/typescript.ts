import { composeModules, offIn } from "../lib/compose.ts"
import type { Composed } from "../lib/compose.ts"
import { checkLintBaseline } from "../lib/lint-baseline.ts"
import type { EntryConfig, ModuleManifest, RuleMap } from "../lib/types.ts"
import { typescriptManifest } from "../modules/typescript/manifest.ts"
import { vitestManifest } from "../modules/vitest/manifest.ts"
import { xstateManifest } from "../modules/xstate/manifest.ts"
import {
  CONFIG_FILES,
  DECLARATION_FILES,
  JAVASCRIPT_FILES,
  JSDOC_RULES,
  OFF_IN_CONFIG_FILES,
  OFF_IN_DECLARATION_FILES,
  OFF_IN_JAVASCRIPT_FILES,
  OFF_IN_TESTS,
  OFF_IN_TYPESCRIPT_FILES,
  TEST_FILES,
  TYPESCRIPT_BASE_RULES,
  TYPESCRIPT_FILES,
} from "./rules/typescript.ts"
import { usesXstate6 } from "./xstate.ts"

export interface TypescriptOptions {
  /** Per-function limits. Each defaults to 20. Set either check to false to disable it. */
  readonly complexity?: {
    readonly cognitive?: number | false
    readonly cyclomatic?: number | false
  }
  /** `@dahaleez/vitest` rules and the built-in `vitest/*` set. Detected from `vitest` or `@effect/vitest`. */
  readonly vitest?: boolean
  /** Enforce XState 6 machine rules. Auto-detected for xstate v6 or @xstate/effect. */
  readonly xstate?: boolean
  /** Allow declaration JSDoc and validate the tags authors supply. Defaults to false. */
  readonly jsdoc?: boolean
  /** Report TypeScript errors in the lint run, through tsrs. Defaults to `true`. */
  readonly typeCheck?: boolean
}

export const TYPESCRIPT_MODULES: ReadonlyArray<ModuleManifest> = [
  typescriptManifest,
  vitestManifest,
  xstateManifest,
]

const complexityRules = (limits: TypescriptOptions["complexity"]): RuleMap => {
  const rules: RuleMap = {}
  if (limits?.cognitive !== undefined) {
    rules["@dahaleez/typescript/max-cognitive-complexity"] =
      limits.cognitive === false ? "off" : ["error", limits.cognitive]
  }
  if (limits?.cyclomatic !== undefined) {
    rules["eslint/complexity"] =
      limits.cyclomatic === false ? "off" : ["error", limits.cyclomatic]
  }
  return rules
}

/** Combine the base with the config an entry's own modules contribute. */
export const withBase = (
  options: TypescriptOptions,
  extra: Composed
): EntryConfig => {
  checkLintBaseline(process.cwd(), process.env["DAHALEEZ_LINT_BASE"])
  const base = composeModules(TYPESCRIPT_MODULES, {
    vitest: options.vitest,
    xstate: options.xstate ?? usesXstate6(),
  })
  return {
    plugins: [
      ...new Set([
        "eslint",
        "typescript",
        "unicorn",
        "import",
        "promise",
        "oxc",
        "node",
        ...(options.jsdoc === true ? (["jsdoc"] as const) : []),
        ...base.plugins,
        ...extra.plugins,
      ] as const),
    ],
    jsPlugins: [...new Set([...base.jsPlugins, ...extra.jsPlugins])],
    categories: {
      correctness: "off",
      nursery: "off",
      pedantic: "off",
      perf: "off",
      restriction: "off",
      style: "off",
      suspicious: "off",
    },
    env: { builtin: true, es2024: true, node: true },
    options: {
      typeAware: true,
      typeCheck: options.typeCheck ?? true,
      reportUnusedDisableDirectives: "error",
    },
    rules: {
      ...TYPESCRIPT_BASE_RULES,
      ...base.rules,
      ...(options.jsdoc === true ? JSDOC_RULES : undefined),
      ...extra.rules,
      ...complexityRules(options.complexity),
    },
    overrides: [
      ...offIn(TYPESCRIPT_FILES, OFF_IN_TYPESCRIPT_FILES),
      ...offIn(JAVASCRIPT_FILES, OFF_IN_JAVASCRIPT_FILES),
      ...offIn(TEST_FILES, OFF_IN_TESTS),
      ...offIn(CONFIG_FILES, OFF_IN_CONFIG_FILES),
      ...offIn(DECLARATION_FILES, OFF_IN_DECLARATION_FILES),
      ...base.overrides,
      ...extra.overrides,
    ],
  }
}

const EMPTY: Composed = { plugins: [], jsPlugins: [], rules: {}, overrides: [] }

/**
 * Strict TypeScript for any project: eslint, typescript (type-aware through
 * tsrs), unicorn, import, promise, oxc and node rules, plus `@dahaleez/typescript`.
 * Vitest rules turn on when `vitest` or `@effect/vitest` is a dependency.
 */
export const typescript = (options: TypescriptOptions = {}): EntryConfig =>
  withBase(options, EMPTY)
