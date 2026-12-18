import { ruleTester } from "../../../../test/rule-tester.ts"
import { iconIdentity } from "./icon-identity.ts"

const options = [
  {
    components: [
      {
        name: "Action",
        from: "ui",
        icon: {
          sources: ["icons"],
          sizes: [16, "sm"],
          slots: ["start"],
          props: ["title"],
        },
        allowRestyling: true,
      },
    ],
  },
]
const withSpinner = [
  {
    components: [
      {
        name: "Action",
        from: "ui",
        icon: {
          sources: ["icons"],
          companions: [{ name: "Spinner", from: "status" }],
        },
      },
    ],
  },
]
const imports =
  'import { Action as A } from "ui"; import * as Icons from "icons"; '
const source = { messageId: "source" }
const value = { messageId: "value" }

ruleTester("tsx").run("icon-identity", iconIdentity, {
  valid: [
    {
      code: `${imports}import { Spinner as Busy } from "status"; A(h,state).children(Busy(h),Icons.Check(h))`,
      options: withSpinner,
      settings: { effectOptionsIndex: { ui: { Action: 2 } } },
    },
    {
      code: `${imports}<A><Icons.Check size={16} slot="start" title="Done"/></A>`,
      options,
    },
    { code: `${imports}A(h,{}).children(Icons.Check(h,{size:"sm"}))`, options },
    {
      code: `${imports}<A><Icons.Check size={size} slot={position}/></A>`,
      options,
    },
    { code: `${imports}<A><Icons.Check {...props}/></A>`, options },
    {
      code: `${imports}function View(A){return <A><Icons.Check size={20}/></A>}`,
      options,
    },
    {
      code: `${imports}function View(Icons){return <A><Icons.Check size={20}/></A>}`,
      options,
    },
    { code: `${imports}<Icons.Check size={20}/>`, options },
  ],
  invalid: [
    {
      code: `${imports}import { Spinner } from "other"; A(h,state).children(Spinner(h))`,
      options: withSpinner,
      settings: { effectOptionsIndex: { ui: { Action: 2 } } },
      errors: [source],
    },
    {
      code: `${imports}import { Unknown } from "status"; <A><Unknown/></A>`,
      options: withSpinner,
      errors: [source],
    },
    {
      code: `${imports}import { Check as Done } from "other"; <A><Done/></A>`,
      options,
      errors: [source],
    },
    {
      code: `${imports}<A><svg/></A>`,
      options,
      errors: [{ messageId: "source", line: 1, column: 69, endColumn: 75 }],
    },
    {
      code: `${imports}const large=24; <A><Icons.Check size={small ? 16 : large} slot="end" color="red"/></A>`,
      options,
      errors: [value, value, { messageId: "prop" }],
    },
    {
      code: `${imports}A(h,{}).children(Icons.Check(h,{size:24,slot:"end"}))`,
      options,
      errors: [value, value],
    },
    {
      code: `${imports}import {Check} from "other"; A(h,{}).children(Check(h,{}))`,
      options,
      errors: [{ messageId: "source", line: 1, column: 112, endColumn: 123 }],
    },
  ],
})
