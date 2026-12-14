import { expect, it } from "vitest"

import { isCompositionContract } from "./composition.ts"

const component = { name: "Field", from: "ui" }

it("accepts unrelated component fields and a strict icon prop list", () => {
  expect(
    isCompositionContract({
      ...component,
      variants: { tone: ["quiet"] },
      icon: { sources: ["ui"], props: [] },
    })
  ).toBe(true)
})

it.each([
  { parent: { ...component, unexpected: true } },
  { dialogTitle: { ...component, name: "" } },
  { requiredParts: [] },
  { loadingPlaceholder: { name: "Skeleton" } },
  { icon: { sources: [] } },
  { icon: { sources: ["ui"], slots: [""] } },
  { icon: { sources: ["ui"], sizes: [0] } },
  { icon: { sources: ["ui"], sizes: [Number.NaN] } },
  { icon: { sources: ["ui"], size: [16] } },
  { icon: { sources: ["ui"], props: [true] } },
])("rejects malformed nested composition options %j", (input) => {
  expect(isCompositionContract({ ...component, ...input })).toBe(false)
})
