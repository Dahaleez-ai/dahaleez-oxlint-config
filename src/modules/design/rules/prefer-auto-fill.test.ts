import { ruleTester } from "../../../../test/rule-tester.ts"
import { preferAutoFill } from "./prefer-auto-fill.ts"

const options = [{ fixedTracks: true }]
const tracks = { messageId: "tracks" }
ruleTester("tsx").run("prefer-auto-fill", preferAutoFill, {
  valid: [
    '<div className="grid-cols-[repeat(auto-fit,10rem)]"/>',
    {
      code: 'const h = local; h.div.class("grid-cols-[repeat(auto-fit,10rem)]")',
      options,
    },
    {
      code: 'import * as Kit from "effect/ui/kit"; Kit.Toggle(h,{}).class("grid-cols-[repeat(auto-fill,10rem)]")',
      options,
    },
    { code: "h.div.class(unknown)", options },
  ],
  invalid: [
    {
      code: '<div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]"/>',
      options,
      errors: [tracks],
    },
    {
      code: 'h.div.class("md:grid-rows-[repeat(auto-fit,_10rem)]")',
      options,
      errors: [tracks],
    },
  ],
})
