import { ruleTester } from "../../../../test/rule-tester.ts"
import { fontPreloadCrossorigin } from "./font-preload-crossorigin.ts"

const errors = [{ messageId: "cors" }]
ruleTester("tsx").run("font-preload-crossorigin", fontPreloadCrossorigin, {
  valid: [
    '<link rel="preload" as="font" crossOrigin="anonymous"/>',
    '<link rel="preload" as="font" crossorigin=""/>',
    '<link rel="preload" as="font" crossOrigin={mode}/>',
    '<link rel="preload" as="image"/>',
    '<link rel="modulepreload" as="font"/>',
    '<link rel={relation} as="font"/>',
    '<link rel="preload" as={resource}/>',
    '<link {...attrs} rel="preload" as="font"/>',
    '<Link rel="preload" as="font"/>',
    'h.link.attrs({rel:"preload",as:"font"}).attr("crossorigin","anonymous")',
    'h.link.attrs(attrs).attr("rel","preload").attr("as","font")',
    'const h = local; h.link.attrs({rel:"preload",as:"font"})',
  ],
  invalid: [
    { code: '<link rel="preload" as="font" href="/body.woff2"/>', errors },
    {
      code: 'const attrs={rel:"PRELOAD",as:"Font"}; <link {...attrs}/>',
      errors,
    },
    { code: 'h.link.attr("rel","preload").attr("as","font")', errors },
    {
      code: 'const as="font"; h.link.attrs({rel:"alternate preload",as})',
      errors,
    },
  ],
})
