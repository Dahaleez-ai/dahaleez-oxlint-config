import { ruleTester } from "../../../../test/rule-tester.ts"
import { componentContracts } from "./component-contracts.ts"

const action = {
  name: "Action",
  from: "@app/ui",
  replaces: [
    "button",
    { name: "Button", from: "old-ui" },
    { name: "Toggle", from: "effect/ui/kit" },
  ],
  variants: { tone: ["quiet", "primary"] },
}
const options = [[action]]
const alias = 'import { Action as Save } from "@app/ui"; '
const prefer = {
  messageId: "prefer",
  data: { name: "Action", from: "@app/ui" },
}
const variant = {
  messageId: "variant",
  data: {
    name: "Action",
    from: "@app/ui",
    prop: "tone",
    allowed: "quiet, primary",
  },
}
const restyle = { messageId: "restyle" }

ruleTester("tsx").run("component-contracts", componentContracts, {
  valid: [
    "<button />",
    {
      code: 'import type { Button } from "old-ui"; type Label = typeof Button',
      options,
    },
    { code: `${alias}<Save tone="quiet" />`, options },
    {
      code: `${alias}function Demo(Save) { return <Save tone="ghost" className="p-2" /> }`,
      options,
    },
    {
      code: 'import { Action } from "other"; <Action tone="ghost" />',
      options,
    },
    { code: 'const h = service; h.button.class("px-2")', options },
    { code: `${alias}<Save tone={dynamic} {...props} />`, options },
    {
      code: `${alias}Save(h,{ tone:"primary" }).class("p-2")`,
      options: [[{ ...action, allowRestyling: true }]],
    },
    {
      code: 'import * as Ui from "@app/ui"; Ui.Action(h, {tone:"quiet"})',
      options,
    },
  ],
  invalid: [
    { code: 'import {Button} from "old-ui"', options, errors: [prefer] },
    {
      code: 'import * as Old from "old-ui"; <Old.Button>Save</Old.Button>',
      options,
      errors: [prefer],
    },
    {
      code: `${alias}Save(h, {}).attr("class", classes)`,
      options,
      errors: [restyle],
    },
    { code: "<button />", options, errors: [prefer] },
    {
      code: 'const view = (h) => h.button.class("p-2").children("Go")',
      options,
      errors: [prefer],
    },
    {
      code: 'import { Button as Old } from "old-ui"; <Old />',
      options,
      errors: [prefer],
    },
    {
      code: 'import { Toggle as KitToggle } from "effect/ui/kit"; KitToggle<Msg>(h, {}).class("px-2")',
      options,
      errors: [prefer],
    },
    {
      code: `${alias}const tone = "ghost" as const; <Save tone={tone} className={classes} style={style} />`,
      options,
      errors: [variant, restyle, restyle],
    },
    {
      code: 'import * as Ui from "@app/ui"; <Ui.Action tone="ghost" />',
      options,
      errors: [variant],
    },
    {
      code: `${alias}Save(h, {tone:"ghost",class:"p-3"}).attr("id","save").style(opts)`,
      options,
      errors: [variant, restyle, restyle],
    },
  ],
})
