import { expect, it } from "vitest"

import { findingsOf, lintProject } from "../oxlint.ts"

const config = (entry: string, jsdoc: boolean, vitest: boolean): string => `
import { ${entry} } from "dahaleez-oxlint-config/${entry}"
import { defineConfig } from "oxlint"

const preset = ${entry}({ jsdoc: ${String(jsdoc)}, vitest: ${String(vitest)} })
export default defineConfig({ extends: [preset], env: preset.env })
`

const examples: ReadonlyArray<readonly [string, string, string]> = [
  [
    "access.ts",
    "eslint(grouped-accessor-pairs)",
    "export class Item { get id(){return 1} value=1; set id(n:number){this.value=n} }",
  ],
  ["pattern.ts", "eslint(no-div-regex)", "export const pattern = /=a/u"],
  ["string.ts", "eslint(no-multi-str)", 'export const text = "a\\\nb"'],
  [
    "callback.ts",
    "node(handle-callback-err)",
    'import { readFile } from "node:fs"; readFile("example", (err, data) => { console.log(data) })',
  ],
  [
    "slice.ts",
    "unicorn(no-length-as-slice-end)",
    "export const rest = (xs: number[]) => xs.slice(1,xs.length)",
  ],
  [
    "flat.ts",
    "unicorn(no-unnecessary-array-flat-depth)",
    "export const rows = (xs: number[][]) => xs.flat(1)",
  ],
  [
    "splice.ts",
    "unicorn(no-unnecessary-array-splice-count)",
    "export const remove = (xs: number[]) => xs.splice(1,xs.length)",
  ],
  [
    "attributes.ts",
    "unicorn(require-module-attributes)",
    'import "./slice.js" with {}',
  ],
  ["bytes.js", "unicorn(no-new-buffer)", "export const bytes = new Buffer(5)"],
  [
    "event.jsx",
    "unicorn(prefer-keyboard-event-key)",
    'window.addEventListener("keydown", e => e.keyCode === 13)',
  ],
]

const optional: ReadonlyArray<readonly [string, string, string]> = [
  [
    "api.ts",
    "jsdoc(check-access)",
    "/** @access global */\nexport const count = 1",
  ],
  [
    "properties.ts",
    "jsdoc(check-property-names)",
    "/**\n * @typedef {object} Row\n * @property {string} title\n * @property {string} title\n */\nexport const size = 1",
  ],
  [
    "implements.ts",
    "jsdoc(implements-on-classes)",
    "/** @implements {Reader} */\nexport function read(){return 1}",
  ],
  [
    "params.ts",
    "jsdoc(require-param-name)",
    "/** @param {string} */\nexport function trim(s:string){return s.trim()}",
  ],
  [
    "property.ts",
    "jsdoc(require-property-name)",
    "/** @property {number} */\nexport const key = 1",
  ],
  [
    "alias.test.ts",
    "vitest(no-alias-methods)",
    'import {it, expect, vi} from "vitest"; it("observes", () => {expect(vi.fn()).toBeCalled()})',
  ],
  [
    "mock.test.ts",
    "vitest(prefer-import-in-mock)",
    'import {vi} from "vitest"; vi.mock("./slice.js")',
  ],
]

const good = {
  "src/data.json": "{}",
  "src/reader.ts": `/// <reference types="node" />
import { readFile } from "node:fs"
import { Effect } from "effect"

/**
 * @category IO
 * @typeParam A - Result
 * @remarks A documented public API.
 * @param path - Source file
 */
export const read = (path: string) => Effect.callback<string, Error>((resume) => {
  readFile(path, "utf8", (err, data) => {
    resume(err === null ? Effect.succeed(data) : Effect.fail(err))
  })
})`,
  "src/view.tsx": `import type { KeyboardEvent } from "react"
export const List = ({rows}: {rows: string[][]}) =>
  <button onKeyDown={(e: KeyboardEvent) => { if(e.key === "Enter"){ e.preventDefault() } }}>{rows.flat().slice(1).join(" ")}</button>`,
  "src/insert.ts":
    "export const replace = (xs:number[]) => xs.splice(0, xs.length, 1)",
  "src/attributes.mjs":
    'import data from "./data.json" with { type: "json" }; export { data }',
  "src/modern.js":
    'export const bytes = Buffer.alloc(8); window.addEventListener("keydown", e => e.key === "Enter")',
  "src/observe.test.ts":
    'import {it, expect, vi} from "vitest"; vi.mock(import("./slice.js")); it("observes", () => {const f = vi.fn(); f(); expect(f).toHaveBeenCalled()})',
  "src/domain.ts":
    "export const build = (Buffer: new (size: number) => object) => new Buffer(5)",
}

const cases = [...examples, ...optional]
const files = Object.fromEntries(
  cases.map(([name, , code]) => [`src/${name}`, code])
)
const codes = new Set(cases.map(([, code]) => code))

it.each(["typescript", "react", "effect"])(
  "checks shared and optional rules with %s()",
  async (entry) => {
    const diagnostics = await lintProject({
      config: config(entry, true, true),
      files: { ...files, ...good },
    })
    expect(
      findingsOf(
        diagnostics.filter(
          (d) => d.filename in good && d.code.startsWith("typescript(TS")
        )
      )
    ).toStrictEqual([])
    const hits = diagnostics.filter(
      (d) => codes.has(d.code) || d.code === "@dahaleez/typescript(no-comments)"
    )
    expect(findingsOf(hits)).toStrictEqual(
      cases.map(([name, code]) => `src/${name} ${code}`).toSorted()
    )
    expect(hits.every((hit) => hit.severity === "error")).toBe(true)
  }
)

it.each([
  { jsdoc: false, vitest: false },
  { jsdoc: true, vitest: false },
  { jsdoc: false, vitest: true },
])(
  "gates JSDoc ($jsdoc) independently from Vitest ($vitest)",
  async ({ jsdoc, vitest }) => {
    const diagnostics = await lintProject({
      config: config("typescript", jsdoc, vitest),
      files,
    })
    const active = optional.filter(([, code]) =>
      code.startsWith("jsdoc(") ? jsdoc : vitest
    )
    expect(
      findingsOf(diagnostics.filter((d) => codes.has(d.code)))
    ).toStrictEqual(
      [...examples, ...active]
        .map(([name, code]) => `src/${name} ${code}`)
        .toSorted()
    )
    expect(
      diagnostics.some((d) => d.code === "@dahaleez/typescript(no-comments)")
    ).toBe(!jsdoc)
  }
)
