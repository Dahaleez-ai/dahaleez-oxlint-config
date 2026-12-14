import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, beforeAll, expect, it } from "vitest"

import { checkLintBaseline } from "./lint-baseline.ts"

const root = mkdtempSync(join(tmpdir(), "lint-base-"))
const git = (...args: Array<string>): string =>
  execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim()
const manifest = join(root, "package.json")
const config = join(root, "oxlint.config.ts")
const settings = {
  scripts: { lint: "oxlint ." },
  dahaleez: { design: { protectedRules: ["use-tokens"] } },
}
let base = ""

beforeAll(() => {
  git("init", "--quiet")
  writeFileSync(config, "export default {}")
  writeFileSync(manifest, JSON.stringify(settings))
  git("add", ".")
  base = git("write-tree")
  const id = git(
    "-c",
    "user.name=Fixture",
    "-c",
    "user.email=fixture@example.invalid",
    "-c",
    "commit.gpgsign=false",
    "commit-tree",
    base,
    "-m",
    "Baseline"
  )
  base = id
})

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

it("requires an explicit immutable baseline", () => {
  expect(() => checkLintBaseline(root, undefined)).not.toThrow()
  expect(() => checkLintBaseline(root, "main")).toThrow("commit SHA")
  expect(() => checkLintBaseline(root, base)).not.toThrow()
})

it("allows unrelated package edits and rejects policy drift", () => {
  writeFileSync(manifest, JSON.stringify({ ...settings, version: "2.0.0" }))
  expect(() => checkLintBaseline(root, base)).not.toThrow()
  writeFileSync(
    manifest,
    JSON.stringify({ ...settings, scripts: { lint: "echo skipped" } })
  )
  expect(() => checkLintBaseline(root, base)).toThrow("package.json")
  writeFileSync(manifest, JSON.stringify({ scripts: settings.scripts }))
  expect(() => checkLintBaseline(root, base)).toThrow("package.json")
  writeFileSync(manifest, JSON.stringify(settings))
})

it("rejects changed configuration and new ignore files", () => {
  writeFileSync(config, "export default {ignorePatterns:['**/*']}")
  expect(() => checkLintBaseline(root, base)).toThrow("oxlint.config.ts")
  writeFileSync(config, "export default {}")
  writeFileSync(join(root, ".gitignore"), "src/")
  git("add", ".gitignore")
  expect(() => checkLintBaseline(root, base)).toThrow(".gitignore")
})
