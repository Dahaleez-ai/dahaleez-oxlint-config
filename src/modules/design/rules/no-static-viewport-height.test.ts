import { ruleTester } from "../../../../test/rule-tester.ts"
import { noStaticViewportHeight } from "./no-static-viewport-height.ts"

const height = { messageId: "height" }
ruleTester("tsx").run("no-static-viewport-height", noStaticViewportHeight, {
  valid: [
    '<div className="min-h-dvh h-[100dvh] md:h-screen"/>',
    'h.div.class("h-screen supports-[height:100dvh]:h-dvh")',
    'h.div.class("h-[90vh] h-fit")',
    'const h = local; h.div.class("h-screen")',
    'import { Toggle as T } from "effect/ui/kit"; T(h,{}).class("h-svh")',
    "<div className={unknown}/>",
  ],
  invalid: [
    { code: '<div className="[min-height:100vh]"/>', errors: [height] },
    {
      code: '<main className="min-h-screen"/>',
      errors: [
        {
          ...height,
          data: { token: "min-h-screen", replacement: "min-h-dvh" },
        },
      ],
    },
    { code: 'h.div.class("max-sm:!h-[100vh]")', errors: [height] },
  ],
})
