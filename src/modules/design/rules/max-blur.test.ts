import { ruleTester } from "../../../../test/rule-tester.ts"
import { maxBlur } from "./max-blur.ts"

const blur = { messageId: "blur" }

ruleTester("tsx").run("max-blur", maxBlur, {
  valid: [
    '<div className="blur-lg blur-[20px] backdrop-blur-[1.25rem]" />',
    '<div className="blur-[var(--blur)] blur-none blur-brand" />',
    'const h = local; h.div.class("blur-2xl")',
    'const note = "blur-xl"',
    { code: 'h.div.class("blur-xl")', options: [{ maxPx: 24 }] },
  ],
  invalid: [
    { code: '<div className="[filter:blur(24px)]"/>', errors: [blur] },
    { code: 'h.div.class("[backdrop-filter:blur(1.5rem)]")', errors: [blur] },
    { code: '<div className="md:backdrop-blur-[20.1px]!" />', errors: [blur] },
    {
      code: 'import { Toggle as T } from "effect/ui/kit"; T(h,{}).class("blur-xl")',
      errors: [blur],
    },
    {
      code: 'const panelStyles = { open: "blur-[2rem]", closed:"blur-2xl" }',
      errors: [blur, blur],
    },
    { code: 'h.div.class("blur-sm")', options: [{ maxPx: 7 }], errors: [blur] },
  ],
})
