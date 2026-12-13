import { ruleTester } from "../../../../test/rule-tester.ts"
import { useTokens } from "./use-tokens.ts"

const color = { messageId: "color" }
const scale = { messageId: "scale" }
const kit =
  'import { Toggle as KitToggle } from "effect/ui/kit"; import { cn } from "#lib/cn"; '
const base = 'const base = "inline-flex " + "text-[13px]"; '

ruleTester("tsx").run("use-tokens", useTokens, {
  valid: [
    '<main className="bg-surface text-primary border-muted p-2 md:text-sm w-[var(--width)] text-[color:var(--ink)]" />',
    'const note = "text-[13px]"; const copy = { label: "bg-red-500" }; <div title={note} />',
    'const label = "text-[13px]"; <div className={cn(label === "bg-red-500" && "block", format("text-[13px]"), { flex: "bg-blue-500" })} />',
    'const h = { button: service }; h.button.class("text-red-500"); service.class("p-[3px]")',
    `${kit}function view(KitToggle) { return KitToggle(h, {}).class("text-red-500") }`,
    'import { Toggle as KitToggle } from "./other"; KitToggle(h).class("bg-red-500")',
    'const base = "bg-red-500"; const view = (base) => h.div.class(base)',
    "const x = y; const y = x; h.span.class(x)",
    {
      code: '<div className="hover:bg-black md:p-[7px]" />',
      options: [{ allow: ["bg-black", "md:p-[7px]"] }],
    },
  ],
  invalid: [
    {
      code: 'const styles = { row: { small: "h-[19px]" } }; const classes = "ring-[5px]"',
      errors: [scale, scale],
    },
    {
      code: '<div className="dark:hover:!bg-sky-600/50 text-white! ring-offset-gray-50 [&:hover]:border-s-red-950" />',
      errors: [color, color, color, color],
    },
    {
      code: '<div className="text-[#abc] bg-[rgb(0_0_0)] [color:oklch(.7_0_0)]" />',
      errors: [color, color, color],
    },
    {
      code: '<div className="mt-[3px] text-[.9rem] -translate-x-[10%] z-[123] rounded-[5px]" />',
      errors: [scale, scale, scale, scale, scale],
    },
    {
      code: 'const base = "p-[13px]" as const; const more = base; <div className={cn(base, more, active && "bg-red-500", {"gap-[9px]": ready})} />',
      errors: [scale, color, scale],
    },
    {
      code: '<div className={`text-[13px] ${ok ? "bg-black" : "bg-action"}`} />',
      errors: [scale, color],
    },
    {
      code: 'import {cn as join} from "#lib/cn"; const base = "bg-white"; h.button.attr("type","button").class(join(base, options.class))',
      errors: [color],
    },
    {
      code: `${kit}${base}KitToggle<Msg>(h, { props: {} }).class(cn(base, options.class))`,
      errors: [scale],
    },
    {
      code: 'import * as Kit from "effect/ui/kit"; Kit.Toggle(h, {}).attr("class", "bg-black")',
      errors: [color],
    },
    {
      code: 'export const tubeStyles = { playLabel: "absolute left-tight px-[0.375em] text-[0.875em]" } as const',
      errors: [scale, scale],
    },
    {
      code: 'const cardClasses = "bg-red-500"; h.div.class(cardClasses); h.div.class(cardClasses)',
      errors: [color],
    },
    {
      code: '<div className="md:hover:!bg-blue-500 gap-7" />',
      options: [
        { replace: { "bg-blue-500": "bg-action", "gap-7": "gap-section" } },
      ],
      errors: [
        {
          messageId: "replace",
          data: {
            token: "md:hover:!bg-blue-500",
            replacement: "md:hover:!bg-action",
          },
        },
        {
          messageId: "replace",
          data: { token: "gap-7", replacement: "gap-section" },
        },
      ],
    },
  ],
})
