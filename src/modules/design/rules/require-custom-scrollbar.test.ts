import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireCustomScrollbar } from "./require-custom-scrollbar.ts"

const options = [
  { components: [{ name: "Panel", from: "ui", customScrollbar: true }] },
]
const alias = 'import {Panel as P} from "ui"; '
const scrollbar = { messageId: "scrollbar" }
ruleTester("tsx").run("require-custom-scrollbar", requireCustomScrollbar, {
  valid: [
    'import {Panel as P} from "ui"; <P className="overflow-auto"/>',
    {
      code: `${alias}<P className="overflow-y-auto scrollbar-thin"/>`,
      options,
    },
    { code: `${alias}<P className="forced-colors:overflow-auto"/>`, options },
    {
      code: `${alias}function local(P){return <P className="overflow-auto"/>}`,
      options,
    },
    { code: `${alias}P(h,{}).class(value)`, options },
    {
      code: 'import {Panel as P} from "another"; <P className="overflow-auto"/>',
      options,
    },
    { code: `${alias}<P><ScrollArea/></P>`, options },
  ],
  invalid: [
    {
      code: `${alias}P(h,{}).class(c?"overflow-auto":"scrollbar-thin")`,
      options,
      errors: [scrollbar],
    },
    {
      code: `${alias}<P className="overflow-auto"/>`,
      options,
      errors: [scrollbar],
    },
    {
      code: 'import * as UI from "ui"; UI.Panel(h,{}).class("overflow-y-auto")',
      options,
      errors: [scrollbar],
    },
  ],
})
