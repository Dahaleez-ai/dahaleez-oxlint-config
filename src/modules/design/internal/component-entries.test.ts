import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, expect, it } from "vitest"

import { checkComponentEntries } from "./component-entries.ts"
import { checkScope } from "./policy.ts"

const root = mkdtempSync(join(tmpdir(), "design-entries-"))
const entries = { "@ui": "index.ts" }
const file = join(root, "index.ts")
const button = { from: "@ui", name: "Button" }

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

it("checks public runtime names before they are consumed without executing source", () => {
  writeFileSync(
    file,
    'export { Action as Button,type Props } from "./button"; export function helper(){}; throw Error("do not execute")'
  )
  expect(() => checkComponentEntries(root, entries, [button])).not.toThrow()
  writeFileSync(file, "export const Badge = () => 1; export type Type = string")
  expect(() => checkComponentEntries(root, entries, [button])).toThrow(
    "Register Badge"
  )
  writeFileSync(file, "export default function Button(){}")
  expect(() => checkComponentEntries(root, entries, [button])).toThrow(
    "Register default"
  )
  writeFileSync(file, 'export * from "./input"')
  expect(() => checkComponentEntries(root, entries, [])).toThrow(
    "named exports"
  )
  writeFileSync(file, 'export type * from "./input"')
  expect(() => checkComponentEntries(root, entries, [])).not.toThrow()
})

it("protects declared ownership, scope and contracts", () => {
  const policy = {
    components: [button],
    componentEntries: entries,
    publicModules: ["@ui"],
    protectedRules: ["component-contracts"],
    globalCss: { allowFiles: ["ui.css"] },
  }
  expect(() => checkScope(policy, { excludeFiles: ["**"] })).toThrow(
    "file scope"
  )
  expect(() => checkScope(policy, { publicModules: [] })).toThrow(
    "publicModules"
  )
  expect(() => checkScope(policy, { componentEntries: {} })).toThrow(
    "componentEntries"
  )
  expect(() =>
    checkScope(policy, { globalCss: { allowFiles: ["app.css"] } })
  ).toThrow("globalCss")
  expect(() =>
    checkScope(policy, { components: [{ ...button, allowRestyling: true }] })
  ).toThrow("protected component")
  expect(() => checkScope(policy, { off: ["no-weakened-lint"] })).toThrow(
    "protected design rule"
  )
  expect(() => checkScope(policy, { components: [button] })).not.toThrow()
})
