import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireBackgroundFallback } from "./require-background-fallback.ts"

const fallback = { messageId: "fallback" }
ruleTester("tsx").run(
  "require-background-fallback",
  requireBackgroundFallback,
  {
    valid: [
      "<div className=\"bg-surface bg-[url('/hero.jpg')]\"/>",
      'h.div.class("bg-[#fff] md:bg-[url(/pattern)]")',
      'h.div.class("bg-gradient-to-r")',
      'import { Toggle as T } from "effect/ui/kit"; T(h,{}).class("bg-white bg-[url(icon)]")',
      'const h = local; h.div.class("bg-[url(/img)]")',
      "<div className={unknown}/>",
    ],
    invalid: [
      {
        code: "<div className=\"bg-center bg-cover bg-no-repeat bg-[url('/img')]\"/>",
        errors: [fallback],
      },
      {
        code: 'h.div.class("bg-[image:url(/img)] md:bg-paper")',
        errors: [fallback],
      },
    ],
  }
)
