import { ruleTester } from "../../../../test/rule-tester.ts"
import { noRawSvgColors } from "./no-raw-svg-colors.ts"

const color = { messageId: "color" }

ruleTester("tsx").run("no-raw-svg-colors", noRawSvgColors, {
  valid: [
    "<svg fill={`url(#${id})`} stroke={`rgb(${rgb})`} />",
    'const circular = "a" + circular; <svg fill={circular} />',
    '<svg fill="currentColor" stroke="none" color="inherit"><path fill="url(#abc)" stroke="var(--line, #333)" /></svg>',
    '<path fill="linear-gradient(red, blue)" stroke="hsl(var(--brand))" />',
    '<svg fill={on ? theme.brand : "var(--muted)"} stroke={stroke ?? "currentColor"} />',
    '<svg fill="context-fill" stroke="transparent" data-color="#f00"/>',
    '<Icon color="red" size="blue" />',
    '<div color="red" fill="#fff" />',
    '<svg {...{fill:"red"}} fill="currentColor" />',
    'h.svg.attrs({fill:"none", stroke:"url(#gradient)"}).children(h.path.attr("d", "red"))',
    'const h = lib; h.path.attr("stroke","#fff"); h.svg.attrs({fill:"red"})',
    'service.attr("fill","white"); chart.stroke("red"); service.attrs({fill:"#fff"})',
    'import { Icon as I } from "effect/ui/kit"; function render(I) { I(h, {fill:"red"}).attr("stroke","#fff") }',
    {
      code: '<svg fill=" #fff " stroke="rebeccapurple" />',
      options: [{ allowColors: ["#fff", "rebeccapurple"] }],
    },
  ],
  invalid: [
    {
      code: 'const hex = "abc"; const red = 255; <svg fill={`#${hex}`} stroke={"rgb(" + red + ", 0, 0)"} />',
      errors: [color, color],
    },
    {
      code: '<svg fill="#ec4899" stroke="#ffffff" color="red" />',
      errors: [color, color, color],
    },
    {
      code: '<svg><stop stopColor="slategray"/><feFlood floodColor="rgb(0 0 0 / .5)" /><feDiffuseLighting lightingColor="hsl(210 40% 98%)"/></svg>',
      errors: [color, color, color],
    },
    {
      code: 'const palette = {brand:"#abcdef12"} as const; const paint = {fill: on ? palette.brand : "none"}; <path {...{...paint,stroke: supplied ?? `#aBcf`}} />',
      errors: [color, color],
    },
    {
      code: 'const extra = {stroke:"oklch(45% 0.1 32)"}; h.svg.attrs({...extra, fill: active && "RED"}).attr("color","white")',
      errors: [color, color, color],
    },
    {
      code: 'const key = "stop-color"; h.linearGradient.attr("color","blue").children(h.stop.attr(key, "color(display-p3 1 0 0)"))',
      errors: [color, color],
    },
    {
      code: 'h.el("feFlood").attr("flood-color", "#abc"); h.path.stroke("black").fill("#fff")',
      errors: [color, color, color],
    },
    {
      code: 'import * as Kit from "effect/ui/kit"; Kit.Icon(h, {fill:"#fff"}).props({stroke: ok ? "currentColor" : "#000"})',
      errors: [color, color],
    },
    {
      code: 'const values = ok ? {fill: "#fff"} : {stroke: "navy"}; <Icon {...values} />',
      options: [{ allowColors: ["#fff"] }],
      errors: [color],
    },
  ],
})
