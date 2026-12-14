import { describe, expect, it } from "vitest"

import { design } from "../../../entries/design.ts"
import { designManifest } from "../manifest.ts"
import { checkScope } from "./policy.ts"

describe("design policy", () => {
  it("ships every check as an error with no configuration", () => {
    const config = design()
    expect(design({})).toStrictEqual(config)
    const ids = Object.keys(designManifest.rules).map(
      (id) => `@dahaleez/design/${id}`
    )
    expect(config.overrides).toHaveLength(1)
    expect(config.overrides?.[0]?.files).toStrictEqual(["**/*"])
    const rules = { ...config.rules, ...config.overrides?.[0]?.rules }
    expect(Object.keys(rules).toSorted()).toStrictEqual(
      [
        ...ids,
        "@dahaleez/tailwind/require-static-classes",
        "@dahaleez/tailwind/use-logical-classes",
      ].toSorted()
    )
    for (const setting of Object.values(rules)) {
      expect(Array.isArray(setting) ? setting[0] : setting).toBe("error")
    }
  })
  it("isolates an override and permits disabling any one rule", () => {
    const base = design().rules ?? {}
    const changed = design({ motion: { maxDurationMs: 420 } }).rules ?? {}
    expect(changed).toStrictEqual({
      ...base,
      "@dahaleez/design/animation-duration": [
        "error",
        { components: [], maxDurationMs: 420 },
      ],
    })
    const off =
      design({ motion: { maxDurationMs: 420 }, off: ["animation-duration"] })
        .rules ?? {}
    expect(Object.keys(off)).toHaveLength(Object.keys(base).length - 1)
    expect(off["@dahaleez/design/animation-duration"]).toBeUndefined()
  })
  it("rejects misspelled configuration in JavaScript", () => {
    const extra = { maxBlurPx: 12, maxBlurrPx: 16 }
    const motion = { maxDurationMs: 200, maxDuration: 600 }
    const tokens = { allow: [], family: {} }
    expect(() => design(extra)).toThrow("design.maxBlurrPx")
    expect(() => design({ motion })).toThrow("design.motion.maxDuration")
    expect(() => design({ tokens })).toThrow("design.tokens.family")
    expect(() =>
      design({ tokens: { families: { "bg?": ["surface"] } } })
    ).toThrow("design.tokens.families")
    expect(() =>
      design({ components: [{ name: "Button", from: "" }] })
    ).toThrow("design.components")
  })
  it("validates limits and protects a declared project scope", () => {
    expect(() => design({ maxBlurPx: -1 })).toThrow(RangeError)
    expect(() => design({ typography: { minMobileInputSize: 0 } })).toThrow(
      RangeError
    )
    expect(() => design({ motion: { maxDurationMs: Number.NaN } })).toThrow(
      RangeError
    )
    expect(() =>
      checkScope({ protectedRules: ["use-tokens"] }, { off: ["use-tokens"] })
    ).toThrow("protected design rule")
    expect(() =>
      checkScope({ files: ["src/**"] }, { files: ["src/narrow/**"] })
    ).toThrow("scope")
  })
})
