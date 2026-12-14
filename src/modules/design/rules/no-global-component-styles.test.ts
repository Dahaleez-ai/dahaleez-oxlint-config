import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, expect, it } from "vitest"

import { ruleTester } from "../../../../test/rule-tester.ts"
import { checkGlobalEntries } from "../internal/global-css.ts"
import { noGlobalComponentStyles } from "./no-global-component-styles.ts"

const cwd = mkdtempSync(join(tmpdir(), "global-css-"))
const files = {
  "safe.css": `:root{--brand:#444} @theme {--color-accent:red} :not([data-slot]) {color:red} [title="[data-slot]"]{display:none} .data-slot{display:block} .button {padding:0}`,
  "global.css": '@import "./inner.css" layer(theme);',
  "inner.css":
    '@layer base { @media (width > 40rem) {\n[data-slot="button"] { background: red } } }',
  "custom.css": ".ui-button {color:red} [data-part] { padding:0 }",
  "nested.css":
    ".wrap { &:is([data-component=card], .other) { @apply p-2 } } [data-slot=label]{ @media print { & > span {display:none} } }",
  "empty.css": "[data-slot] { /* empty */ }",
}

for (const [path, css] of Object.entries(files)) {
  writeFileSync(join(cwd, path), css)
}

afterAll(() => {
  rmSync(cwd, { recursive: true, force: true })
})

const code = 'import "./global.css"'
const issue = { messageId: "override" }

ruleTester().run("no-global-component-styles", noGlobalComponentStyles, {
  valid: [
    {
      cwd,
      code: 'import "./safe.css"; import "./custom.css"; import "./empty.css"',
    },
    { cwd, code, options: [{ allowFiles: ["inner.css"] }] },
    {
      cwd,
      code: 'import type {Theme} from "./global.css"; import "./global.css?url"',
    },
  ],
  invalid: [
    {
      cwd,
      code,
      errors: [
        { ...issue, data: { location: 'inner.css:2:1 [data-slot="button"]' } },
      ],
    },
    { cwd, code: 'import("./nested.css")', errors: [issue, issue] },
    {
      cwd,
      code: 'import "./custom.css"',
      options: [
        { protectedClasses: ["ui-button"], protectedAttributes: ["data-part"] },
      ],
      errors: [issue, issue],
    },
    { cwd, code, options: [{ allowFiles: ["global.css"] }], errors: [issue] },
  ],
})

it("checks standalone styles and their imports even without a JS entry", () => {
  expect(() => checkGlobalEntries(cwd, { entries: ["global.css"] })).toThrow(
    "inner.css"
  )
  expect(() => checkGlobalEntries(cwd, { entries: ["missing.css"] })).toThrow(
    "Cannot read"
  )
  expect(() => checkGlobalEntries(cwd, { entries: ["safe.css"] })).not.toThrow()
})
