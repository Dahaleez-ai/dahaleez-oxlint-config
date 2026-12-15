import { compile } from "tailwindcss"
import { expect, it } from "vitest"

import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireVisibleFocus } from "./require-visible-focus.ts"

const focus = { messageId: "focus" }

ruleTester("tsx").run("require-visible-focus", requireVisibleFocus, {
  valid: [
    '<button className="outline-none focus-visible:outline-2 focus-visible:outline-solid"/>',
    'h.button.class("outline-hidden", "focus:outline-dashed focus:outline-2")',
    '<input className="outline-0 focus-visible:outline-2"/>',
    '<input className="outline-none outline-solid focus-visible:outline-2"/>',
    'h.input.class("outline-none focus-visible:ring-[3px]")',
    "<button className={`outline-none${suffix}`} />",
    '<input className="focus-visible:outline-2" />',
    'h.button.class(cn("outline-none","focus-visible:ring-2"))',
    'const h = local; h.button.class("outline-none")',
    'const note = "focus:outline-none"',
  ],
  invalid: [
    {
      code: '<button className="outline-none focus-visible:outline-2"/>',
      errors: [{ ...focus, data: { token: "outline-none" } }],
    },
    {
      code: 'h.button.class("outline-hidden focus-visible:outline-2")',
      errors: [focus],
    },
    {
      code: '<input className="outline-0 focus-visible:outline-solid"/>',
      errors: [focus],
    },
    {
      code: 'h.input.class("outline-none focus-visible:outline-2 md:focus-visible:outline-solid")',
      errors: [focus],
    },
    {
      code: '<button className={cn("outline-none focus-visible:outline-2", flag && "focus-visible:outline-solid")}/>',
      errors: [focus],
    },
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

it("compiles outline widths against the style set by the removal utility", async () => {
  const compiler = await compile("@tailwind utilities;")
  const css = compiler.build([
    "outline-none",
    "outline-hidden",
    "outline-0",
    "focus-visible:outline-2",
    "focus-visible:outline-solid",
  ])
  expect(css).toMatch(/\.outline-none\s*\{[^}]*--tw-outline-style:\s*none/u)
  expect(css).toMatch(/\.outline-hidden\s*\{[^}]*--tw-outline-style:\s*none/u)
  expect(css).toMatch(/\.outline-0\s*\{[^}]*outline-width:\s*0px/u)
  expect(css).toMatch(
    /outline-2:focus-visible\s*\{[^}]*outline-style:\s*var\(--tw-outline-style\)/u
  )
  expect(css).toMatch(
    /outline-solid:focus-visible\s*\{[^}]*--tw-outline-style:\s*solid/u
  )
})
