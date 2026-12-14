import { ruleTester } from "../../../../test/rule-tester.ts"
import { applicationStyling } from "./application-styling.ts"

const options = [
  {
    restrictApplicationStyling: true,
    components: [
      { name: "Stack", from: "#ui", allowClassGroups: ["placement"] },
    ],
  },
]
const styling = { messageId: "styling" }
const dom = { messageId: "dom" }

ruleTester("tsx").run("application-styling", applicationStyling, {
  valid: [
    {
      code: 'import * as Schema from "effect/Schema"; Schema.Struct({className:Schema.String, style:Schema.String})',
      options,
    },
    {
      code: 'import {Stack} from "#ui"; const Row = Stack; Row(h,{}).class("m-2")',
      options,
    },
    {
      code: 'import { Stack } from "#ui"; const Row = Stack; <Row className="m-2" />',
      options,
    },
    '<div className="flex" style={{padding:8}} />',
    {
      code: '<div className="flex" />',
      options: [{ restrictApplicationStyling: false }],
    },
    {
      code: 'import { Stack as Row } from "#ui"; <Row className="m-4" />',
      options,
    },
    {
      code: 'import * as UI from "#ui"; UI.Stack(h, {}).class("m-4")',
      options,
    },
    { code: 'const h = model; h.div.class("data")', options },
    { code: 'const view = h => h.div.attr("title", "note")', options },
    {
      code: 'function render(document) { document.body.style.color = "red" }',
      options,
    },
    {
      code: 'settings.style.color = "red"; model.className = "data"; node.classList.contains("ok"); node.setAttribute("id", "test")',
      options,
    },
  ],
  invalid: [
    {
      code: '<div className="flex" style={styles} />',
      options,
      errors: [styling, styling],
    },
    {
      code: 'const props = { className:"flex" }; <div {...props} />',
      options,
      errors: [styling],
    },
    {
      code: 'import { Stack } from "#ui"; function view(Stack) { return <Stack className="m-4"/> }',
      options,
      errors: [styling],
    },
    {
      code: 'const view = h => h.div.class("flex").attr("style", style)',
      options,
      errors: [styling, styling],
    },
    {
      code: 'import { Toggle as T } from "effect/ui/kit"; T(h, { class:"flex" })',
      options,
      errors: [styling],
    },
    {
      code: 'const el = document.querySelector("main")!; el.style.width = width; el.className = css',
      options,
      errors: [dom, dom],
    },
    {
      code: 'document.body.style.cssText = "margin:0"; const apply = (node: HTMLDivElement) => node.style.color = "red"',
      options,
      errors: [dom, dom],
    },
    {
      code: 'node.classList.add("flex"); node.style.setProperty("--x", value); node.setAttribute("class", value)',
      options,
      errors: [dom, dom, dom],
    },
  ],
})
