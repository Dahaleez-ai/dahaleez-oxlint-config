import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireHoverAlternative } from "./require-hover-alternative.ts"

const hover = { messageId: "hover" }
ruleTester("tsx").run("require-hover-alternative", requireHoverAlternative, {
  valid: [
    'h.div.class("[&:hover]:underline active:underline")',
    '<button className="hover:underline group-hover:block"/>',
    'h.div.class("[@media(hover:hover)]:[&:hover]:underline")',
    'const h = local; h.button.class("[&:hover]:block")',
    'h.button.class("pointer-fine:[&:hover]:block")',
    'import {cn as join} from "./utils"; h.button.class(join("[&:hover]:underline","focus-visible:underline"))',
    "<button className={state}/>",
  ],
  invalid: [
    {
      code: '<button className={flag ? "[&:hover]:underline" : "focus:underline"}/>',
      errors: [hover],
    },
    {
      code: '<button className="[&:hover]:underline focus-visible:ring-2"/>',
      errors: [hover],
    },
    {
      code: 'h.button.class("md:[&:hover]:block lg:focus:block")',
      errors: [hover],
    },
  ],
})
