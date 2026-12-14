import { ruleTester } from "../../../../test/rule-tester.ts"
import { loadingPlaceholder } from "./loading-placeholder.ts"

const options = [
  {
    components: [
      {
        name: "View",
        from: "ui",
        loadingPlaceholder: { name: "Skeleton", from: "ui" },
      },
    ],
  },
]
const imports = 'import {View as Page, Skeleton as Pending} from "ui"; '
const errors = [{ messageId: "placeholder" }]

ruleTester("tsx").run("loading-placeholder", loadingPlaceholder, {
  valid: [
    {
      code: `${imports}<Page loading={busy}>{busy ? <Fallback/> : <main/>}</Page>`,
      options,
    },
    {
      code: `${imports}<Page loading={busy}>{busy ? <Pending/> : <main/>}</Page>`,
      options,
    },
    {
      code: `${imports}<Page loading={busy}>{busy ? fallback : <main/>}</Page>`,
      options,
    },
    {
      code: `${imports}<Page loading={busy}>{refreshing ? null : <main/>}</Page>`,
      options,
    },
    {
      code: `${imports}<Page loading={busy}><main/>{!busy && <footer/>}</Page>`,
      options,
    },
    {
      code: `${imports}function View(Page){return <Page loading={busy}>{busy ? null : <main/>}</Page>}`,
      options,
    },
    {
      code: `${imports}Page(h,{loading:busy}).children(busy ? Pending(h,{}) : h.main)`,
      options,
    },
  ],
  invalid: [
    {
      code: `${imports}<Page loading={busy}>{busy ? null : <main/>}</Page>`,
      options,
      errors: [
        { messageId: "placeholder", line: 1, column: 83, endColumn: 87 },
      ],
    },
    {
      code: `${imports}<Page loading={busy}>{busy ? <div/> : <main/>}</Page>`,
      options,
      errors,
    },
    {
      code: `${imports}Page(h,{loading:busy}).children(!busy && h.main)`,
      options,
      errors: [
        { messageId: "placeholder", line: 1, column: 86, endColumn: 101 },
      ],
    },
  ],
})
