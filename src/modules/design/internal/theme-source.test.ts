import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, expect, it } from "vitest"

import { themeFor } from "./theme-source.ts"

const root = mkdtempSync(join(tmpdir(), "dahaleez-theme-"))

afterAll(() => {
  rmSync(root, { recursive: true, force: true })
})

it("invalidates a cached compiler on a nested theme edit", async () => {
  const entry = join(root, "app.css")
  const colors = join(root, "colors.css")
  writeFileSync(entry, '@import "tailwindcss"; @import "./colors.css";')
  writeFileSync(colors, "@theme { --color-brand: #ff1267 }")
  const first = await themeFor(root, entry)
  expect(await themeFor(root, entry)).toBe(first)
  expect(first.compiler.candidatesToCss(["bg-brand"])[0]).toBeTruthy()
  writeFileSync(colors, "@theme { --color-action: #fff }")
  const next = await themeFor(root, entry)
  expect(next).not.toBe(first)
  expect(next.compiler.candidatesToCss(["bg-brand"])[0]).toBeNull()
  expect(next.compiler.candidatesToCss(["bg-action"])[0]).toBeTruthy()
})

it("refuses oversized sheets and modules in nested imports", async () => {
  const entry = join(root, "limits.css")
  const nested = join(root, "limits-theme.css")
  writeFileSync(entry, '@import "./limits-theme.css";')
  writeFileSync(nested, " ".repeat(256 * 1024 + 1))
  await expect(themeFor(root, entry)).rejects.toThrow("read limit")
  writeFileSync(nested, '@plugin "./user.js";')
  await expect(themeFor(root, entry)).rejects.toThrow("not evaluated")
})

it("keeps the theme import budget bounded for cyclic imports", async () => {
  const entry = join(root, "cycle.css")
  writeFileSync(entry, '@import "./cycle.css";')
  await expect(themeFor(root, entry)).rejects.toThrow(
    /too many|circular|cycle|recursion/iu
  )
})

it("resolves style-only CSS exports and confines them to their package", async () => {
  const entry = join(root, "imports.css")
  const pkg = join(root, "node_modules", "styles")
  const manifest = join(pkg, "package.json")
  mkdirSync(pkg, { recursive: true })
  writeFileSync(
    manifest,
    JSON.stringify({ exports: { ".": { style: "./tokens.css" } } })
  )
  writeFileSync(join(pkg, "tokens.css"), "@theme { --color-ink: #112233 }")
  writeFileSync(entry, '@import "styles";')
  const theme = await themeFor(root, entry)
  expect(theme.compiler.resolveThemeValue("--color-ink")).toBe("#112233")
  writeFileSync(
    manifest,
    JSON.stringify({ exports: { ".": { style: "./../../other.css" } } })
  )
  writeFileSync(join(root, "other.css"), "@theme { --color-ink: #112233 }")
  const other = join(root, "alternate.css")
  writeFileSync(other, '@import "styles";')
  await expect(themeFor(root, other)).rejects.toThrow(/exports|package/i)
})
