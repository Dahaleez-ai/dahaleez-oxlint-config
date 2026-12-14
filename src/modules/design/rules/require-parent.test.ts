import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireParent } from "./require-parent.ts"

const options = [
  {
    components: [
      { name: "FieldTitle", from: "ui", parent: { name: "Field", from: "ui" } },
    ],
  },
]
const imports = 'import { Field as F, FieldTitle as T } from "ui"; '
const errors = [{ messageId: "parent" }]

ruleTester("tsx").run("require-parent", requireParent, {
  valid: [
    {
      code: `${imports}const Parent=F, Title=T; <Parent><Title/></Parent>`,
      options,
    },
    "<FieldTitle />",
    { code: `${imports}<F><><T /></></F>`, options },
    { code: `${imports}F(h, {}).children(T(h, {}))`, options },
    { code: `${imports}function View(T){return <T/>}`, options },
    { code: 'import {FieldTitle} from "unrelated"; <FieldTitle/>', options },
  ],
  invalid: [
    { code: `${imports}const Title=T; <Title/>`, options, errors },
    { code: `${imports}const Title=T; Title(h,{})`, options, errors },
    {
      code: `${imports}<T/>`,
      options,
      errors: [{ messageId: "parent", line: 1, column: 50, endColumn: 54 }],
    },
    {
      code: `${imports}h.div.children(T(h, {}))`,
      options,
      errors: [{ messageId: "parent", line: 1, column: 65, endColumn: 73 }],
    },
    {
      code: `${imports}import {Field} from "other"; <Field><T/></Field>`,
      options,
      errors,
    },
  ],
})
