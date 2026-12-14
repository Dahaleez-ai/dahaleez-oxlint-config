import { ruleTester } from "../../../../test/rule-tester.ts"
import { noViewportWidth } from "./no-viewport-width.ts"

ruleTester("tsx").run("no-viewport-width", noViewportWidth, {
  valid: [
    '<div className="w-full max-w-screen-md h-screen" />',
    'const h = local; h.div.class("w-screen")',
    'const label = "w-screen"; h.div.attr("title",label)',
  ],
  invalid: [
    {
      code: '<div className="md:!w-screen" />',
      errors: [
        {
          messageId: "width",
          data: { token: "md:!w-screen", replacement: "md:!w-full" },
        },
      ],
    },
    {
      code: 'import {cn as join} from "./lib"; h.div.class(join("min-w-screen", attrs.class))',
      errors: [{ messageId: "width" }],
    },
  ],
})
