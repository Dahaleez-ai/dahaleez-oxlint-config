import { ruleTester } from "../../../../test/rule-tester.ts"
import { noDeadVariants } from "./no-dead-variants.ts"

const dead = { messageId: "dead" }

ruleTester("tsx").run("no-dead-variants", noDeadVariants, {
  valid: [
    '<a href="/" className="aria-disabled:opacity-40 group-disabled:block before:block" />',
    'h.fieldset.class("disabled:opacity-50")',
    '<input type="checkbox" className="before:block after:hidden"/>',
    'h.input.attr("type", kind).class("after:block")',
    '<input {...props} className="after:hidden"/>',
    '<Link className="disabled:opacity-50"/>',
    'import {Link as L} from "./ui"; L(h,{}).class("disabled:hidden")',
    '<custom-field className="disabled:hidden" />',
    '<div className="*:disabled:hidden **:enabled:block [&>button]:disabled:p-2"/>',
    'h.input.class("[&+label]:before:block")',
    'const h=other; h.a.class("disabled:opacity-50")',
    "<img className={`before:bg-${tone}`}/>",
    '<button className="disabled:opacity-50 enabled:hover:underline"/>',
  ],
  invalid: [
    {
      code: '<a href="/" className="md:disabled:opacity-40 enabled:hover:underline" />',
      errors: [
        {
          ...dead,
          data: {
            token: "md:disabled:opacity-40",
            variant: "disabled",
            tag: "a",
          },
        },
        dead,
      ],
    },
    { code: 'h.img.class("after:block!")', errors: [dead] },
    { code: '<input className="before:absolute"/>', errors: [dead] },
    {
      code: 'const kind = "EMAIL"; h.input.attr("type",kind).class("md:after:hidden")',
      errors: [dead],
    },
    { code: 'h.div.attrs({class:"disabled:p-2"})', errors: [dead] },
    {
      code: '<textarea className={ok ? "before:block" : "focus:outline"}/>',
      errors: [dead],
    },
  ],
})
