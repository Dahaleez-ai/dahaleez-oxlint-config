import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireFocusVisible } from "./require-focus-visible.ts"

const alias = 'import { Toggle as T } from "effect/ui/kit"; '
const kit = 'import * as Kit from "effect/ui/kit"; '
const options = [
  {
    components: [{ from: "effect/ui/kit", name: "Toggle", focusVisible: true }],
  },
]
const issue = { messageId: "focusVisible" }

ruleTester("tsx").run("require-focus-visible", requireFocusVisible, {
  valid: [
    {
      code: `${alias}function Demo(T){ return <T className="focus:ring-2"/> }`,
      options,
    },
    '<button className="focus-visible:ring-2"/>',
    '<button className="focus:outline-none focus:ring-0"/>',
    '<button className="focus:ring-2 focus-visible:outline-2"/>',
    '<input className="focus:ring-2"/>',
    "<button className={dynamic}/>",
    { code: `${alias}<T className="focus:ring-accent" />`, options },
    'const h = local; h.button.class("focus:ring-2")',
  ],
  invalid: [
    {
      code: '<button className={ok ? "focus-visible:ring-2" : "focus:ring-2"}/>',
      errors: [issue],
    },
    {
      code: 'const shared="focus:ring-2"; <><button className={shared}/><button className={shared}/></>',
      errors: [issue],
    },
    {
      code: '<button className="focus:outline-none focus:ring-2"/>',
      errors: [issue],
    },
    { code: 'h.button.class("focus:ring")', errors: [issue] },
    {
      code: `${kit}Kit.Toggle(h,{}).class("md:focus:ring-4")`,
      options,
      errors: [issue],
    },
    {
      code: `${alias}<T className="focus:outline-2" />`,
      options,
      errors: [
        {
          ...issue,
          data: {
            token: "focus:outline-2",
            replacement: "focus-visible:outline-2",
          },
        },
      ],
    },
  ],
})
