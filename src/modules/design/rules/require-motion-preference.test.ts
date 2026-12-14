import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireMotionPreference } from "./require-motion-preference.ts"

const motion = { messageId: "motion" }

ruleTester("tsx").run("require-motion-preference", requireMotionPreference, {
  valid: [
    '<div className="motion-safe:animate-pulse animate-none" />',
    'h.div.class("animate-spin", "motion-reduce:animate-none")',
    'const h = local; h.div.class("animate-spin")',
    '<div className="scroll-smooth motion-reduce:scroll-auto" />',
  ],
  invalid: [
    {
      code: 'h.div.class(active ? "animate-spin" : "motion-reduce:animate-none")',
      errors: [motion],
    },
    {
      code: '<div className="animate-spin md:motion-reduce:animate-none"/>',
      errors: [motion],
    },
    {
      code: '<div className="md:animate-bounce" />',
      errors: [
        {
          ...motion,
          data: {
            token: "md:animate-bounce",
            fallback: "md:motion-reduce:animate-none",
          },
        },
      ],
    },
    {
      code: 'import * as Kit from "effect/ui/kit"; Kit.Toggle(h, {}).class("scroll-smooth animate-spin")',
      errors: [motion, motion],
    },
    {
      code: 'const base = "animate-spin"; h.div.class(base,"motion-reduce:animate-none"); h.div.class(base)',
      errors: [motion],
    },
  ],
})
