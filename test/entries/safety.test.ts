import { expect, it } from "vitest"

import { findingsOf, lintProject } from "../oxlint.ts"

const config = (entry: string): string => `
import { ${entry} } from "dahaleez-oxlint-config/${entry}"
import { defineConfig } from "oxlint"

const preset = ${entry}()
export default defineConfig({ extends: [preset], env: preset.env })
`

const examples: ReadonlyArray<readonly [string, string, string]> = [
  [
    "setter",
    "eslint(accessor-pairs)",
    "export const settings = {set value(n: number) { console.log(n) }}",
  ],
  [
    "named",
    "eslint(func-name-matching)",
    "export const load = function save() {return 1}",
  ],
  [
    "keys",
    "eslint(guard-for-in)",
    "export const copy = (obj: Record<string,string>) => {for (const k in obj) { console.log(k) }}",
  ],
  [
    "constructor",
    "eslint(no-constructor-return)",
    "export class Item { constructor(item: Item) {return item} }",
  ],
  [
    "closure",
    "eslint(no-loop-func)",
    "export const callbacks = (items: string[]) => {let total=0; const out: (()=>number)[]=[]; for (const s of items) {total+=s.length; out.push(()=>total)} return out}",
  ],
  ["assign", "eslint(no-multi-assign)", "let a, b; a = b = 1; export {a,b}"],
  [
    "loop",
    "eslint(no-unreachable-loop)",
    "export const first = (a: string[]) => {for (const v of a) {return v} return ''}",
  ],
  [
    "literal",
    "eslint(prefer-regex-literals)",
    'export const pattern = new RegExp("abc", "u")',
  ],
  [
    "signature",
    "typescript(method-signature-style)",
    "export interface Props {onChange(value: string): void}",
  ],
  [
    "timer",
    "unicorn(explicit-timer-delay)",
    "export const timer = setTimeout(() => console.log(1))",
  ],
  [
    "options",
    "unicorn(no-object-as-default-parameter)",
    "export const list = (opts: {page?:number} = {page:1}) => opts.page",
  ],
  [
    "set",
    "unicorn(no-useless-collection-argument)",
    "export const ids = (xs?: string[]) => new Set(xs ?? [])",
  ],
  [
    "toggle",
    "unicorn(prefer-classlist-toggle)",
    "export const toggle = (el: Element, on:boolean) => {if(on){el.classList.add('open')}else{el.classList.remove('open')}}",
  ],
  [
    "pairs",
    "unicorn(prefer-object-from-entries)",
    "declare const pairs: [string,number][]; declare const lodash: { fromPairs: typeof Object.fromEntries }; export const byId = lodash.fromPairs(pairs)",
  ],
  [
    "response",
    "unicorn(prefer-response-static-json)",
    "export const send = () => new Response(JSON.stringify({ok:true}))",
  ],
  [
    "join",
    "unicorn(require-array-join-separator)",
    "export const joined = ['one','two'].join()",
  ],
  [
    "digits",
    "unicorn(require-number-to-fixed-digits-argument)",
    "export const price = (n:number) => n.toFixed()",
  ],
  [
    "reverse",
    "@dahaleez/typescript(no-array-reverse)",
    "export const newest = (xs: number[]) => xs.reverse()",
  ],
]

const safe = `
export interface Props {
  readonly onChange: (value: string) => void
}

export const render = (xs: ReadonlyArray<number>): string =>
  xs.toReversed().map((value) => value.toFixed(2)).join(", ")

export const pageOf = ({ page = 1 } = {}): number => page

export const send = (): Response => Response.json({ ok: true })

export const point = (s: string): number | undefined => s.codePointAt(0)

export const match = /^.$/u

export const keys = (obj: Record<string, string>): void => {
  for (const key in obj) {
    if (Object.hasOwn(obj, key)) {
      send()
    }
  }
}
`

it.each(["typescript", "react", "effect"])(
  "exercises shared safeguards in %s()",
  async (entry) => {
    const files = Object.fromEntries(
      examples.map(([name, , code]) => [`src/${name}.ts`, code])
    )
    const diagnostics = await lintProject({
      config: config(entry),
      files: { ...files, "src/safe.ts": safe },
    })
    const codes = new Set(examples.map(([, code]) => code))
    const hits = diagnostics.filter((d) => codes.has(d.code))
    expect(findingsOf(hits)).toStrictEqual(
      examples.map(([name, code]) => `src/${name}.ts ${code}`).toSorted()
    )
    expect(hits.every((hit) => hit.severity === "error")).toBe(true)
  }
)

it("allows Effect entry points, protocol code units and intentional dictionary cleanup", async () => {
  const diagnostics = await lintProject({
    config: config("effect"),
    files: {
      "src/merge.d.ts":
        'declare module "widget" { interface Reset { reset(): void; reset(n:number): void } }',
      "src/consumer.d.mts": "export interface Service { run(): void }",
      "src/consumer.d.cts": "export interface Service { run(): void }",
      "src/legacy.ts": `export const swap = (root: Element, next: Element, last: Element) => root.replaceChild(next, last)
export const read = (blob: Blob, progress: () => void) => {
  const reader = new FileReader()
  reader.onprogress = progress
  reader.readAsArrayBuffer(blob)
  return reader
}
export const toggle = (state: { value: boolean }) => {
  if (state.value) { state.value = !state.value; return 1 }
  else { state.value = !state.value; return 2 }
}`,
      "src/user.ts":
        'import { Schema } from "effect"\nexport const User = Schema.Struct({ id: Schema.String })',
      "src/index.ts": 'export * from "./user.ts"',
      "src/setup.test.ts":
        "declare const process: { env: Record<string, string | undefined> }\nexport const clear = (key: string) => { delete process.env[key] }",
      "src/hash.ts":
        "export const unit = (s: string): number => s.charCodeAt(0)",
      "src/page.ts": `import { Effect } from "effect"

export const pages = (load: (cursor: string) => Effect.Effect<string | undefined>) =>
  Effect.gen(function* () {
    let cursor: string | undefined = "start"
    while (cursor !== undefined) {
      const page: string = cursor
      cursor = yield* Effect.suspend(() => load(page))
    }
  })`,
    },
  })
  const forbidden = new Set([
    "typescript(method-signature-style)",
    "unicorn(prefer-modern-dom-apis)",
    "unicorn(prefer-blob-reading-methods)",
    "oxc(branches-sharing-code)",
    "oxc(no-barrel-file)",
    "typescript(no-dynamic-delete)",
    "unicorn(prefer-code-point)",
    "eslint(no-loop-func)",
  ])
  expect(
    diagnostics.filter(
      (item) =>
        forbidden.has(item.code) || item.code.startsWith("typescript(TS")
    )
  ).toStrictEqual([])
})

const uiCases = {
  react: {
    "src/table.tsx": `import { useState } from "react"

interface Props {
  readonly rows: Array<number>
  onChange(value: number): void
}

export const Table = ({rows, onChange}: Props) => {
  const [history] = useState(rows)
  const title = history.reverse().join()

  return <button onClick={() => onChange(rows.length)}>{title}</button>
}
`,
    "src/prices.tsx": `export const Prices = ({rows}: {readonly rows: ReadonlyArray<number>}) =>
  <span>{rows.toReversed().map((n) => n.toFixed(2)).join(", ")}</span>`,
    "src/price.tsx": `export const Price = ({amount}: {readonly amount: number}) =>
  <span>{amount.toFixed()}</span>`,
    "src/actions.tsx": `export const Actions = ({labels}: {readonly labels: ReadonlyArray<string>}) => {
  let index = 0
  const buttons = []
  for (const label of labels) {
    index += 1
    buttons.push(<button key={label} onClick={() => console.log(index)}>{label}</button>)
  }
  return <>{buttons}</>
}`,
  },
  effect: {
    "src/table.ts": `import { Effect } from "effect"
import type { Html } from "effect/ui/html"

export interface Props {
  onChange(value: number): void
}

export const render = (h: Html.H<never>, rows: Array<number>) =>
  Effect.sync(() => h.span(rows.reverse().join()))`,
    "src/prices.ts": `import { Array as Arr, Effect, Option } from "effect"
import type { Html } from "effect/ui/html"

export const prices = (h: Html.H<never>, rows: ReadonlyArray<number>) =>
  Effect.sync(() => h.span(Arr.reverse(rows).map((n) => n.toFixed(2)).join(", ")))

export const clean = (token: Option.Option<string>) =>
  Option.map(token, (text) => text.trim())`,
    "src/price.ts": `import { Effect } from "effect"

export const price = (amount: number) => Effect.succeed(amount.toFixed())`,
    "src/actions.ts": `import { Effect } from "effect"

export const actions = (labels: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    let index = 0
    const actions = []
    for (const label of labels) {
      index += 1
      actions.push(Effect.sync(() => [index,label]))
    }
    return yield* Effect.all(actions)
  })`,
  },
}

it.each(["react", "effect"] as const)(
  "checks %s UI handlers and allows non-mutating views",
  async (entry) => {
    const diagnostics = await lintProject({
      config: config(entry),
      files: uiCases[entry],
    })
    const codes = new Set(examples.map(([, code]) => code))
    const suffix = entry === "react" ? "tsx" : "ts"
    expect(
      findingsOf(
        diagnostics.filter(
          (d) =>
            codes.has(d.code) ||
            d.code.startsWith("typescript(TS") ||
            d.code.includes("no-array-method-this-argument")
        )
      )
    ).toStrictEqual([
      `src/actions.${suffix} eslint(no-loop-func)`,
      `src/price.${suffix} unicorn(require-number-to-fixed-digits-argument)`,
      `src/table.${suffix} @dahaleez/typescript(no-array-reverse)`,
      `src/table.${suffix} typescript(method-signature-style)`,
      `src/table.${suffix} unicorn(require-array-join-separator)`,
    ])
  }
)
