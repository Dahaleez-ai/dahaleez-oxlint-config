import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { defineRule } from "@oxlint/plugins"
import { afterAll, beforeAll } from "vitest"

import { ruleTester } from "../../../../test/rule-tester.ts"
import { importedClass } from "./imported-classes.ts"

const dir = mkdtempSync(join(tmpdir(), "dahaleez-imports-"))
const cwd = join(dir, "app")
const constant = 'export const base = "flex"'
const numbered = Array.from({ length: 16 }, (_, index) => `file${index}`)
const modules = {
  ...Object.fromEntries(numbered.map((name) => [`${name}.ts`, constant])),
  "duplicate.ts": 'const a = "x", b = "y"; export { a as base, b as base }',
  "classes.ts": `
    const prefix = "bg-"
    export const base = (prefix + "red-500") as const
    const sizes = { sm: "p-1", ["large"]: { base } } satisfies Record<string, unknown>
    export { sizes as variants }
    export default { main: \`grid\` }
    const rowStyles = { row: "gap-4" }
    export { rowStyles as rows }
    export const classes = { icon: "size-6" }
    throw new Error("must not execute")
  `,
  "plain.js": constant,
  "dynamic.ts": `
    export let mutable = "block"
    export const computed = { [key]: "block", button: "flex" }
    export const flags = { ...other, button: "flex" }
    export const dup = { button: "flex", button: "grid" }
    export const getter = { get button() { return "block" } }
    export const call = getValue()
    export const partial = "bg-" + tone
    export const deep = ${'"x" + '.repeat(20)}"z"
  `,
  "barrel.ts": 'export { base } from "./classes.js"',
  "bad.ts": `${constant}; const broken = `,
  "large.ts": `${constant}${" ".repeat(64 * 1024)}`,
  "ambiguous.ts": constant,
  "ambiguous.js": constant,
  "node_modules/pkg.ts": constant,
  "../outside.ts": constant,
}

beforeAll(() => {
  mkdirSync(join(cwd, "node_modules"), { recursive: true })
  for (const [path, text] of Object.entries(modules)) {
    writeFileSync(join(cwd, path), text)
  }
  symlinkSync(join(dir, "outside.ts"), join(cwd, "link.ts"))
})

afterAll(() => {
  rmSync(dir, { recursive: true, force: true })
})

const report = defineRule({
  meta: { type: "problem", schema: [], messages: { resolved: "{{text}}" } },
  create(context) {
    return {
      ExpressionStatement(node) {
        const text = importedClass(context, node.expression)
        if (text !== undefined) {
          context.report({ node, messageId: "resolved", data: { text } })
        }
      },
    }
  },
})

const resolved = (text: string) => ({ messageId: "resolved", data: { text } })

ruleTester().run("importedClass", report, {
  valid: [
    {
      cwd,
      code: 'import { base, variants } from "./classes.js"; function f(base, variants) { base; variants.sm }',
    },
    {
      cwd,
      code: 'import type { base } from "./classes"; import { type variants } from "./classes"; base; variants.sm',
    },
    {
      cwd,
      code: 'import { variants } from "./classes"; variants[key]; variants; variants.missing',
    },
    {
      cwd,
      code: 'import * as m from "./dynamic"; m.mutable; m.computed.button; m.flags.button; m.dup.button; m.getter.button; m.call; m.partial; m.deep',
    },
    ...[
      "./duplicate",
      "./barrel",
      "./bad",
      "./large",
      "./missing",
      "./ambiguous.js",
      "./ambiguous",
      "./node_modules/pkg",
      "../outside",
      "./link.ts",
      "plain.js",
      "./plain.js?raw",
    ].map((source) => ({
      cwd,
      code: `import { base } from "${source}"; base`,
    })),
  ],
  invalid: [
    {
      cwd,
      code: 'import {rows, classes as icons} from "./classes"; rows.row; icons.icon',
      errors: [resolved("gap-4"), resolved("size-6")],
    },
    {
      cwd,
      code: [
        ...numbered.map(
          (name) => `import { base as ${name} } from "./${name}"; ${name};`
        ),
        'import { base } from "./classes"; base;',
        "file0;",
      ].join("\n"),
      errors: [
        ...numbered.map(() => resolved("flex")),
        { ...resolved("flex"), line: 18 },
      ],
    },
    {
      cwd,
      filename: "components/card.ts",
      code: 'import sheet, { base as color, variants as sizes } from "../classes.js"; color; sizes["sm"]; sheet.main',
      errors: [resolved("bg-red-500"), resolved("p-1"), resolved("grid")],
    },
    {
      cwd,
      code: 'import * as ui from "./classes"; ui.base; ui["variants"].large.base',
      errors: [resolved("bg-red-500"), resolved("bg-red-500")],
    },
    {
      cwd,
      code: 'import { base } from "./plain.js"; base',
      errors: [resolved("flex")],
    },
  ],
})
