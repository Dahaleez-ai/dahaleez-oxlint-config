import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, beforeAll } from "vitest"

import { ruleTester } from "../../../../test/rule-tester.ts"
import { stylesheetPolicy } from "./stylesheet-policy.ts"

const dir = mkdtempSync(join(tmpdir(), "dahaleez-css-"))
const cwd = join(dir, "app")
const files = {
  "global.css":
    "html { overflow-y: auto } :root { scrollbar-gutter: stable both-edges }",
  "overrides.css": "html { overflow: auto; overflow-y: hidden }",
  "nested.css": ".panel { overflow: scroll } html { overflow: auto hidden }",
  "guarded.css": `
    @media (hover) or (pointer: fine) { .one:hover { display: block } }
    @media screen and (hover: hover) { article:hover { color: red } }
    @media (pointer:fine), (any-hover:hover) { a:hover { color: blue } }
    button:hover, button:focus-visible { color: green }
    .card { &:hover { color: red } &:focus-within { color: blue } }
    .card:not(:hover), [title=":hover"] { display: block }
  `,
  "valid-theme.css": `
    @theme inline {
      --color-*: initial;
      --color-primary: var(--ink);
      @keyframes spin { to { transform: rotate(1turn) } }
    }
    @property --space { syntax:"<length>"; inherits: false; initial-value: 0px }
    .card { color: var(--color-primary); padding: var(--space); margin: var(--maybe, 0); content: "var(--quoted)" }
  `,
  "palette.css": ":root { --ink: red }",
  "background.css": `
    .cover { background: #fff url("a.png") no-repeat center / cover }
    .tile { background-image: url(a.png); background-color: red; background-repeat: repeat }
  `,
  "unknown.css": "a { color: var(--runtime) }",
  "incomplete.css": '@import "tailwindcss"; a { color: var(--color-primary) }',
  "partial.css":
    '@import "./missing.css"; button:hover { color: var(--inherited) }',
  "invalid.css": "html { overflow: auto;",
  "large.css": `html { overflow: auto }${" ".repeat(256 * 1024)}`,
  "deep.css": `${"@layer a {".repeat(60)}html { overflow: auto }${"}".repeat(60)}`,
  "bad-root.css": "html {\n  overflow: hidden auto;\n}",
  "bad-hover.css": "@media (hover: hover), print { a:hover { color: red } }",
  "bad-theme.css": "@theme { color: red; .a { color: blue } }",
  "shorthand.css":
    '.a { background: url("/hero.png") center/cover no-repeat } .b { background:url(a.png) 50%/cover no-repeat } .c { background: red url(a.png) center/cover no-repeat }',
  "bad-bg.css": ".card { background-image: url(banner.png) }",
  "cycle.css": '@import url("./other.css") layer(base);',
  "other.css": '@import "./cycle.css";\n:root { overflow-y: scroll }',
  "map.css":
    "a:hover { color: red } /*# sourceMappingURL=data:application/json,%ZZ */",
}

beforeAll(() => {
  mkdirSync(cwd)
  for (const [path, css] of Object.entries(files)) {
    writeFileSync(join(cwd, path), css)
  }
  mkdirSync(join(cwd, "folder.css"))
  mkdirSync(join(cwd, "node_modules"))
  writeFileSync(join(cwd, "node_modules", "package.css"), files["bad-root.css"])
  const outside = join(dir, "outside.css")
  writeFileSync(outside, files["bad-root.css"])
  symlinkSync(outside, join(cwd, "link.css"))
})

afterAll(() => {
  rmSync(dir, { recursive: true, force: true })
})

ruleTester().run("stylesheet-policy", stylesheetPolicy, {
  valid: [
    {
      cwd,
      code: 'import "./global.css"; import "./nested.css"; import "./guarded.css"; import "./background.css"',
    },
    { cwd, code: 'import "./valid-theme.css"; import "./palette.css"' },
    {
      cwd,
      code: 'import "./unknown.css"',
      options: [{ defined: ["--runtime"] }],
    },
    { cwd, code: 'import "./incomplete.css"' },
    { cwd, code: 'import "./overrides.css"' },
    { cwd, code: 'import "package/theme.css"; import "./unknown.css"' },
    {
      cwd,
      code: 'import "./missing.css"; import "./invalid.css"; import "./folder.css"; import "./large.css"; import "./deep.css"',
    },
    {
      cwd,
      code: 'import "../outside.css"; import "./link.css"; import "./node_modules/package.css"',
    },
    {
      cwd,
      code: 'import type Styles from "./bad-root.css"; import { type CSS } from "./bad-hover.css"; import "pkg/style.css"; import "./bad-bg.css?url"',
    },
    {
      cwd,
      code: 'const css = "./bad-root.css"; const styles = (load) => load(css); import(path)',
    },
  ],
  invalid: [
    {
      cwd,
      code: 'import "./shorthand.css"',
      errors: [{ messageId: "fallback" }, { messageId: "fallback" }],
    },
    {
      cwd,
      code: 'import "./bad-root.css"',
      errors: [
        {
          messageId: "gutter",
          line: 1,
          column: 7,
          data: { location: "bad-root.css:2:3" },
        },
      ],
    },
    {
      cwd,
      filename: "views/page.ts",
      code: 'import styles from "../cycle.css"; import "../cycle.css"',
      errors: [{ messageId: "gutter", data: { location: "other.css:2:9" } }],
    },
    {
      cwd,
      code: 'import("./bad-hover.css")',
      errors: [{ messageId: "hover" }],
    },
    {
      cwd,
      code: 'import "./partial.css"; import "./map.css"',
      errors: [{ messageId: "hover" }, { messageId: "hover" }],
    },
    {
      cwd,
      code: 'import "./bad-theme.css"',
      errors: [{ messageId: "theme" }, { messageId: "theme" }],
    },
    {
      cwd,
      code: 'import "./unknown.css"',
      errors: [
        {
          messageId: "variable",
          data: { location: "unknown.css:1:5", name: "--runtime" },
        },
      ],
    },
    {
      cwd,
      code: 'import "./bad-bg.css"',
      errors: [{ messageId: "fallback" }, { messageId: "repeat" }],
    },
  ],
})
