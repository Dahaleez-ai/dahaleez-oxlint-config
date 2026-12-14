import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireBackgroundRepeat } from "./require-background-repeat.ts"

const repeat = { messageId: "repeat" }
ruleTester("tsx").run("require-background-repeat", requireBackgroundRepeat, {
  valid: [
    '<div className="bg-no-repeat bg-[url(/img)]"/>',
    'h.div.class("bg-repeat-x md:bg-[url(/img)]")',
    'h.div.class("bg-repeat bg-[url(/img)]")',
    'const h = local; h.div.class("bg-[url(/img)]")',
    'import { Toggle as T } from "effect/ui/kit"; T(h,{}).class("bg-[url(icon)] bg-repeat-round")',
    "<div className={unknown}/>",
  ],
  invalid: [
    {
      code: '<div className="bg-paper bg-[url(/hero)] md:bg-no-repeat"/>',
      errors: [repeat],
    },
    {
      code: 'h.div.class("[background-image:url(image)] bg-center")',
      errors: [repeat],
    },
  ],
})
