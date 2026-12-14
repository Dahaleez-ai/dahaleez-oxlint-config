import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireVisibleFocus } from "./require-visible-focus.ts"

const focus = { messageId: "focus" }

ruleTester("tsx").run("require-visible-focus", requireVisibleFocus, {
  valid: [
    '<input className="focus-visible:outline-2" />',
    'h.button.class(cn("outline-none","focus-visible:ring-2"))',
    'const h = local; h.button.class("outline-none")',
    'const note = "focus:outline-none"',
  ],
  invalid: [
    {
      code: '<button className={active ? "outline-none" : "focus-visible:ring-2"} />',
      errors: [focus],
    },
    {
      code: 'h.button.class("outline-hidden md:focus-visible:ring-2")',
      errors: [focus],
    },
    {
      code: '<button className="focus:outline-none focus:ring-0" />',
      errors: [focus],
    },
    {
      code: 'import { Toggle as T } from "effect/ui/kit"; T(h, {}).class("outline-hidden")',
      errors: [focus],
    },
    {
      code: 'const cardStyles = {a:"outline-0",b:"focus:ring-2"}',
      errors: [focus],
    },
  ],
})
