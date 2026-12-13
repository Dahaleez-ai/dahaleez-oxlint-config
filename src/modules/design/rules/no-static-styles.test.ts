import { ruleTester } from "../../../../test/rule-tester.ts"
import { noStaticStyles } from "./no-static-styles.ts"

const property = { messageId: "property" }

ruleTester("tsx").run("no-static-styles", noStaticStyles, {
  valid: [
    '<div style={{width, "--accent": "#fff", height: `${height}px`}} />',
    'const style = {color:"red"}; service.style(style)',
    'import { Toggle as T } from "effect/ui/kit"; function f(T) { T(h).style({ color: "red" }) }',
    'h.div.style({"--color": "#aaa", height: state.height})',
  ],
  invalid: [
    {
      code: 'const n = 10; const look = {padding:n, color:"#fff",width}; <div style={look} />',
      errors: [property, property],
    },
    {
      code: 'h.div.attr("style","padding: 4px")',
      errors: [{ messageId: "style" }],
    },
    {
      code: 'import * as Kit from "effect/ui/kit"; Kit.Toggle(h, {}).style({margin: "8px"})',
      errors: [property],
    },
  ],
})
