import { ruleTester } from "../../../../test/rule-tester.ts"
import { labelSelection } from "./label-selection.ts"

const alias = 'import { Toggle as T } from "effect/ui/kit"; '
const kit = 'import * as Kit from "effect/ui/kit"; '
const options = [
  {
    components: [
      { from: "effect/ui/kit", name: "Toggle", disableLabelSelection: true },
    ],
  },
]
const issue = { messageId: "disableLabelSelection" }

ruleTester("tsx").run("label-selection", labelSelection, {
  valid: [
    { code: `${alias}<T><svg/></T>`, options },
    { code: `${alias}<T>{dynamic}</T>`, options },
    { code: `${alias}function Demo(T){ return <T>Save</T> }`, options },
    "<button>Copy me</button>",
    '<p className="select-text">Copy</p>',
    { code: `${alias}<T className="select-none">Save</T>`, options },
    { code: `${alias}<T className={dynamic}>Save</T>`, options },
    { code: `${alias}<T contentEditable>Copy</T>`, options },
  ],
  invalid: [
    {
      code: `${alias}<T className={c?"select-none":"select-text"}>Save</T>`,
      options,
      errors: [issue],
    },
    { code: `${alias}<T label="Save"/>`, options, errors: [issue] },
    { code: `${alias}<T>Save</T>`, options, errors: [issue] },
    {
      code: `${kit}Kit.Toggle(h,{}).class("select-text").children("Save")`,
      options,
      errors: [issue],
    },
  ],
})
