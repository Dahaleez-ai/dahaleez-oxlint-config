import { ruleTester } from "../../../../test/rule-tester.ts"
import { noStaticStyles } from "./no-static-styles.ts"

const property = { messageId: "property" }
const opaque = { messageId: "opaque" }
const color = { messageId: "color" }
const tag = { messageId: "tag" }

ruleTester("tsx").run("no-static-styles", noStaticStyles, {
  valid: [
    'import { Toggle as T } from "./other"; T(h, {style:{width}}).style(opts)',
    '<div style={{"--w": width, "--height": `${height}px`, "--accent": "var(--brand)"}} />',
    'h.div.style({"--color": state.color, "--gap": 4, "--paint": "url(#abc)"})',
    "const props = {style:{width}}; <Box {...props} style={undefined} />",
    '<div {...props} style={ok ? null : {"--size": n}} />',
    'h.div.attrs({ style: enabled && {"--size": size} })',
    'const style = {color:"red"}; service.style(style)',
    "const h = lib; h.div.attrs({style: opts}); h.style.children(css)",
    'import { Toggle as T } from "effect/ui/kit"; function f(T) { T(h).style({ color: "red" }) }',
    'import { HtmlHead } from "effect/ui/html"; function f(HtmlHead) { HtmlHead.style(css) }',
    'import {style} from "other"; style(css); <Style />',
    {
      code: '<div style={{width, height: `${height}px`, "--logo": " #fff "}} />',
      options: [
        { allowDynamicProperties: ["width", "height"], allowColors: ["#fff"] },
      ],
    },
  ],
  invalid: [
    {
      code: 'import * as UI from "effect/ui/html"; UI.HtmlHead.style(text)',
      errors: [tag],
    },
    {
      code: 'const n = 16; <div style={{width: `${n}px`, height: n + "px", "--brand": "#" + "abc"}} />',
      options: [{ allowDynamicProperties: ["width", "height"] }],
      errors: [property, property, color],
    },
    {
      code: '<div style={{ get color() {return "red"} }} />',
      errors: [opaque],
    },
    {
      code: 'const n = 10; const look = {padding:n, color:"#fff", width}; <div style={look} />',
      errors: [property, property, property],
    },
    {
      code: 'h.div.attr("style","padding: 4px")',
      errors: [{ messageId: "style" }],
    },
    {
      code: 'import * as Kit from "effect/ui/kit"; Kit.Toggle(h, {}).style({margin: "8px"})',
      errors: [property],
    },
    {
      code: 'import { Toggle as T } from "effect/ui/kit"; T(h, {style: opts}).attrs({id:"btn"}).style({height: `${n}px`})',
      errors: [opaque, property],
    },
    {
      code: "<style>{`.card { padding: 16px }`}</style>",
      errors: [tag],
    },
    {
      code: 'h.style.children(css); h.el("style").children(css)',
      errors: [tag, tag],
    },
    {
      code: 'import { HtmlHead as Head } from "effect/ui/html"; Head.style(css)',
      errors: [tag],
    },
    {
      code: 'import { style as css } from "effect/ui/html/HtmlHead"; css(text)',
      errors: [tag],
    },
    {
      code: "<><div style={unknownStyles} /><Box style={getStyle()} /><span style={{...props.style, [key]: val}} /></>",
      errors: [opaque, opaque, opaque, opaque],
    },
    {
      code: "const base = {width}; const props = {style: show ? {...base} : current}; <Box {...{...props}} />",
      errors: [property, opaque],
    },
    {
      code: 'const key = "style"; const accent = "#123abc"; h.div.attrs({[key]:{...base,"--accent": dark ? accent : "var(--fg)"}})',
      errors: [color, opaque],
    },
    {
      code: 'const css = { vars: {"--a":"red","--b": on && "oklch(0.4 0 0)"}}; <div style={css.vars} />',
      errors: [color, color],
    },
    {
      code: 'const fixed = 42; h.div.style({height: on ? height : fixed, width: -2, opacity: x, "--accent":"#abc"})',
      options: [
        { allowDynamicProperties: ["height", "width"], allowColors: ["#fff"] },
      ],
      errors: [property, property, property, color],
    },
    {
      code: "const base = {padding: 2}; const repeated = {...base, ...base}; <><div style={repeated} /><div style={base} /></>",
      errors: [property],
    },
  ],
})
