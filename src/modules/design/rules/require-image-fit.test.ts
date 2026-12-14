import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireImageFit } from "./require-image-fit.ts"

const fit = { messageId: "fit" }
ruleTester("tsx").run("require-image-fit", requireImageFit, {
  valid: [
    '<img className={wide ? "w-12" : "h-12"}/>',
    '<img width="128" height="64" className="w-full h-auto"/>',
    'h.img.class("size-10 object-cover")',
    'const h=local; h.img.class("size-10")',
    '<img className="h-12"/>',
    'h.img.class("w-full md:h-10 md:object-contain")',
    '<img className="w-[var(--width)] h-10"/>',
    'import {Image as I} from "ui"; <I className="size-10"/>',
    '<img className="w-10 h-10" style={{objectFit:fit}}/>',
  ],
  invalid: [
    { code: '<img className="h-32 w-full object-center"/>', errors: [fit] },
    { code: 'h.img.class("size-10")', errors: [fit] },
    {
      code: 'const image="h-[180px]"; h.img.class("w-full",image)',
      errors: [fit],
    },
  ],
})
