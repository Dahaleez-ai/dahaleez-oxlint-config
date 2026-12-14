import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { isDeepStrictEqual } from "node:util"

import type { DesignOptions, DesignTokens } from "../../../entries/design.ts"
import { isPlainObject } from "../../../lib/decode.ts"
import { designManifest } from "../manifest.ts"
import { isContract } from "./components.ts"
import type { ComponentContract } from "./components.ts"

interface ProjectPolicy {
  readonly components?: ReadonlyArray<ComponentContract>
  readonly componentEntries?: Readonly<Record<string, string>>
  readonly globalCss?: NonNullable<DesignOptions["globalCss"]>
  readonly publicModules?: ReadonlyArray<string>
  readonly protectedRules?: ReadonlyArray<string>
  readonly files?: ReadonlyArray<string>
  readonly excludeFiles?: ReadonlyArray<string>
}

const list = (value: unknown): value is ReadonlyArray<string> =>
  Array.isArray(value) &&
  value.every((item: unknown) => typeof item === "string" && item.length > 0)

const flag = (value: unknown): boolean => typeof value === "boolean"

type Validator = typeof flag

const validateFields = <T extends object>(
  value: unknown,
  fields: Readonly<Record<keyof T, Validator>>,
  path: string
): boolean => {
  if (!isPlainObject(value)) {
    return false
  }
  const checks = new Map<string, Validator>(Object.entries(fields))
  for (const [key, field] of Object.entries(value)) {
    const validate = checks.get(key)
    if (validate === undefined) {
      throw new TypeError(`Unknown design option ${path}.${key}.`)
    }
    if (field !== undefined && !validate(field)) {
      throw new TypeError(`Invalid design option ${path}.${key}.`)
    }
  }
  return true
}

const limit =
  (path: string, positive = false): Validator =>
  (value) => {
    if (
      typeof value !== "number" ||
      !Number.isFinite(value) ||
      value < 0 ||
      (positive && value === 0)
    ) {
      throw new RangeError(
        `Invalid design limit ${path}. Supply a finite ${positive ? "positive" : "non-negative"} number.`
      )
    }
    return true
  }

const ruleNames = (value: unknown): boolean => {
  if (!list(value)) {
    return false
  }
  for (const id of value) {
    if (
      id !== "require-static-classes" &&
      id !== "use-logical-classes" &&
      !Object.hasOwn(designManifest.rules, id)
    ) {
      throw new TypeError(`Unknown design rule ${id}. Use its short rule name.`)
    }
  }
  return true
}

const tokens: Validator = (value) =>
  validateFields<DesignTokens>(
    value,
    {
      theme: (path) =>
        path === false || (typeof path === "string" && path.endsWith(".css")),
      stylesheets: (paths) =>
        list(paths) && paths.every((path) => path.endsWith(".css")),
      allow: list,
      replace: (map) =>
        isPlainObject(map) &&
        Object.entries(map).every(
          ([key, item]: [string, unknown]) =>
            key.length > 0 && typeof item === "string" && item.length > 0
        ),
      families: (map) =>
        isPlainObject(map) &&
        Object.entries(map).every(
          ([key, items]: [string, unknown]) =>
            /^[a-z][\w-]*$/u.test(key) && list(items)
        ),
    },
    "design.tokens"
  )

const contracts: Validator = (value) =>
  Array.isArray(value) && value.every((item: unknown) => isContract(item))

const componentEntries: Validator = (value) =>
  isPlainObject(value) &&
  Object.entries(value).every(
    ([from, path]: [string, unknown]) =>
      from.length > 0 && typeof path === "string" && path.length > 0
  )
const cssFiles: Validator = (value) =>
  list(value) && value.every((file) => file.endsWith(".css"))
const globalCss: Validator = (value) =>
  validateFields<NonNullable<DesignOptions["globalCss"]>>(
    value,
    {
      entries: cssFiles,
      allowFiles: cssFiles,
      protectedClasses: list,
      protectedAttributes: list,
    },
    "design.globalCss"
  )

export const validateOptions = (options: DesignOptions): void => {
  if (
    !validateFields<DesignOptions>(
      options,
      {
        files: list,
        excludeFiles: list,
        tokens,
        styles: (value) =>
          validateFields<NonNullable<DesignOptions["styles"]>>(
            value,
            {
              allowColors: list,
              allowDynamicProperties: list,
            },
            "design.styles"
          ),
        classes: (value) =>
          validateFields<NonNullable<DesignOptions["classes"]>>(
            value,
            {
              allowHelpers: list,
              allowPassthrough: list,
              allowComponentSpreads: flag,
            },
            "design.classes"
          ),
        components: contracts,
        componentEntries,
        globalCss,
        publicModules: list,
        restrictApplicationStyling: flag,
        motion: (value) =>
          validateFields<NonNullable<DesignOptions["motion"]>>(
            value,
            {
              maxDurationMs: limit("motion.maxDurationMs"),
            },
            "design.motion"
          ),
        typography: (value) =>
          validateFields<NonNullable<DesignOptions["typography"]>>(
            value,
            {
              minMobileInputSize: limit("typography.minMobileInputSize", true),
            },
            "design.typography"
          ),
        maxBlurPx: limit("maxBlurPx"),
        definedVariables: list,
        completeVariableInventory: flag,
        fixedTracks: flag,
        off: ruleNames,
      },
      "design"
    )
  ) {
    throw new TypeError("Expected design options to be an object.")
  }
}

const isPolicy = (input: unknown): input is ProjectPolicy =>
  validateFields<ProjectPolicy>(
    input,
    {
      components: contracts,
      componentEntries,
      globalCss,
      publicModules: list,
      protectedRules: ruleNames,
      files: list,
      excludeFiles: list,
    },
    "dahaleez.design"
  )

/** Read declarative package policy only, without loading application modules. */
export const projectPolicy = (): ProjectPolicy => {
  const file = join(process.cwd(), "package.json")
  if (!existsSync(file)) {
    return {}
  }
  const data: unknown = JSON.parse(readFileSync(file, "utf8"))
  if (
    !isPlainObject(data) ||
    !("dahaleez" in data) ||
    !isPlainObject(data.dahaleez) ||
    !("design" in data.dahaleez)
  ) {
    return {}
  }
  const policy = data.dahaleez.design
  if (!isPolicy(policy)) {
    throw new TypeError(
      "Invalid dahaleez.design in package.json. Check components, publicModules, protectedRules, files and excludeFiles."
    )
  }
  return policy
}

export const mergeComponents = (
  base: ReadonlyArray<ComponentContract>,
  overrides: ReadonlyArray<ComponentContract>
): ReadonlyArray<ComponentContract> => {
  const merged = new Map<string, ComponentContract>()
  for (const item of [...base, ...overrides]) {
    const key = JSON.stringify([item.from, item.name])
    const previous = merged.get(key)
    merged.set(
      key,
      previous === undefined
        ? item
        : {
            ...previous,
            ...item,
            variants: { ...previous.variants, ...item.variants },
          }
    )
  }
  return [...merged.values()]
}

const checkProtectedContracts = (
  policy: ProjectPolicy,
  options: DesignOptions
): void => {
  if (policy.protectedRules?.includes("component-contracts") === true) {
    for (const override of options.components ?? []) {
      const original = policy.components?.find(
        (item) => item.name === override.name && item.from === override.from
      )
      if (original && !isDeepStrictEqual(original, override)) {
        throw new TypeError(
          `Cannot replace the protected component contract for ${override.name}.`
        )
      }
    }
  }
}

export const checkScope = (
  policy: ProjectPolicy,
  options: DesignOptions
): void => {
  for (const field of [
    "files",
    "excludeFiles",
    "publicModules",
    "componentEntries",
    "globalCss",
  ] as const) {
    if (
      policy[field] !== undefined &&
      options[field] !== undefined &&
      !isDeepStrictEqual(policy[field], options[field])
    ) {
      throw new TypeError(
        `The design preset must match the ${field} scope or policy declared in package.json.`
      )
    }
  }
  if (!policy.protectedRules || policy.protectedRules.length === 0) {
    return
  }
  if (
    ((options.excludeFiles?.length ?? 0) > 0 &&
      policy.excludeFiles === undefined) ||
    (options.files !== undefined && policy.files === undefined)
  ) {
    throw new TypeError(
      "Declare the complete file scope for protected rules in package.json."
    )
  }
  checkProtectedContracts(policy, options)
  for (const name of options.off ?? []) {
    if (name === "no-weakened-lint" || policy.protectedRules.includes(name)) {
      throw new TypeError(
        `Cannot disable protected design rule ${name} in this package.`
      )
    }
  }
}
