import { ruleTester } from "../../../../test/rule-tester.ts"
import { registeredComponents } from "./registered-components.ts"

const options = [
  { publicModules: ["@ui"], components: [{ from: "@ui", name: "Button" }] },
]
const errors = [{ messageId: "missing" }]

ruleTester("tsx").run("registered-components", registeredComponents, {
  valid: [
    'import {Badge} from "@ui"; <Badge/>',
    ...[
      'import {Button as Save} from "@ui"; <Save/>; Save(h,{})',
      'import * as UI from "@ui"; UI.Button(h,{}).children("OK"); <UI.Button/>',
      'import {Badge} from "@ui"; function view(Badge){return <Badge/>}',
      'import {Badge} from "@other"; <Badge/>',
      'import {format,Color} from "@ui"; format(h); Color("red")',
      'import type {ButtonProps} from "@ui"; type T=ButtonProps',
    ].map((code) => ({ code, options })),
  ],
  invalid: [
    'import {Badge as Button} from "@ui"; <Button/>',
    'import * as UI from "@ui"; <UI.Badge/>',
    'import * as UI from "@ui"; UI.Badge(h,{}).class("flex")',
    'import {Badge} from "@ui"; Badge(h,{})',
    'import Badge from "@ui"; <Badge/>',
  ].map((code) => ({ code, options, errors })),
})
