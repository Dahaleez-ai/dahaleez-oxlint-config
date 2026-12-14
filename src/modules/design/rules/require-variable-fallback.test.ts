import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { beforeAll, afterAll } from "vitest"

import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireVariableFallback } from "./require-variable-fallback.ts"

const cwd = mkdtempSync(join(tmpdir(), "dahaleez-layout-"))

beforeAll(() => {
  writeFileSync(join(cwd, "theme.css"), '@import "./tokens.css";')
  writeFileSync(join(cwd, "tokens.css"), ":root { --width: 12rem }")
  writeFileSync(join(cwd, "partial.css"), '@import "host-package";')
})

afterAll(() => {
  rmSync(cwd, { recursive: true, force: true })
})

const variable = { messageId: "variable" }
const options = [{ defined: ["--ink"] }]

ruleTester("tsx").run("require-variable-fallback", requireVariableFallback, {
  valid: [
    { cwd, code: 'import "./theme.css"; h.div.class("w-[var(--width)]")' },
    { cwd, code: 'import "./partial.css"; h.div.class("w-[var(--unknown)]")' },
    {
      cwd,
      options,
      code: 'import "./theme.css"; <div className="w-[var(--width)] text-[color:var(--ink)]"/>',
    },
    '<div className="w-[var(--host)]"/>',
    'import "./missing.css"; h.div.class("w-[var(--host)]")',
    { code: '<div className="w-[var(--panel,20rem)]"/>', options },
    { code: 'h.div.class("[--gap:1rem] md:mb-[var(--gap)]")', options },
    { code: 'const h = local; h.div.class("w-[var(--panel)]")', options },
    {
      code: 'import { Toggle as T } from "effect/ui/kit"; T(h,{}).class("h-[var(--button)]")',
      options,
    },
    { code: '<div className="text-[color:var(--ink)]"/>', options },
    {
      code: '<div style={{"--width":w}} className="w-[var(--width)]"/>',
      options,
    },
    {
      code: 'h.div.style({"--width":w}).children(h.div.class("w-[var(--width)]"))',
      options,
    },
    {
      code: '<div className="[--width:10rem]"><p className="w-[var(--width)]"/></div>',
      options,
    },
    { code: '<div style={style} className="w-[var(--width)]"/>', options },
    { code: '<div {...props} className="w-[var(--width)]"/>', options },
    { code: "<div className=\"content-['var(--literal)']\"/>", options },
  ],
  invalid: [
    {
      cwd,
      code: 'import "./theme.css"; <div className="w-[var(--missing)]"/>',
      errors: [variable],
    },
    {
      code: '<div className="w-[var(--panel)] md:[--panel:100%]"/>',
      options,
      errors: [variable],
    },
    {
      code: 'h.div.class("h-[calc(100%_-_var(--gap))]")',
      options,
      errors: [variable],
    },
    {
      code: 'h.div.class("w-[var(--panel,var(--backup))]")',
      options,
      errors: [{ ...variable, data: { name: "--backup" } }],
    },
    {
      code: 'const w="w-[var(--missing)]"; h.div.class(w); h.p.class(w)',
      options: [{ defined: [] }],
      errors: [variable],
    },
  ],
})
