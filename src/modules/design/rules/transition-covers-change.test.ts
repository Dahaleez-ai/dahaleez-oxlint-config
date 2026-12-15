import { ruleTester } from "../../../../test/rule-tester.ts"
import { transitionCoversChange } from "./transition-covers-change.ts"

const missing = { messageId: "missing" }

ruleTester("tsx").run("transition-covers-change", transitionCoversChange, {
  valid: [
    '<div className="transition-transform hover:scale-95"/>',
    'h.div.class("transition-[transform,_scale,translate,rotate] active:scale-95 focus:translate-x-1 hover:rotate-12")',
    '<button className="transition-[transform] hover:rotate-x-45 hover:skew-x-2"/>',
    'h.div.class("transition-[transform] scale-95 translate-x-1 rotate-12")',
    '<div className="transition-[opacity] hover:scale-95"/>',
    '<div className="transition-[transform] before:hover:scale-95 [&>span]:hover:scale-110"/>',
    'h.button.class("md:transition-[transform] lg:active:scale-95")',
    '<button className={ok ? "transition-[transform]" : "hover:scale-95"}/>',
    'h.button.class("transition-[transform] hover:transition-transform hover:scale-95")',
    '<button className="transition-[transform,all] hover:scale-95"/>',
    'h.div.class("transition-[var(--props,_transform)] hover:scale-105")',
    "<div className={`transition-[transform] hover:scale-${size}`}/>",
    'const h=local; h.div.class("transition-[transform] hover:scale-95")',
  ],
  invalid: [
    {
      code: '<div className={cn("transition-[transform]", open && "scale-90")}/>',
      errors: [missing],
    },
    {
      code: '<button className="transition-[transform,opacity] active:scale-95"/>',
      errors: [
        {
          ...missing,
          data: {
            token: "transition-[transform,opacity]",
            properties: "scale",
          },
        },
      ],
    },
    {
      code: 'h.div.class("transition-[transform]", "group-hover:-translate-y-0.5 hover:rotate-12 active:scale-x-90")',
      errors: [
        {
          ...missing,
          data: {
            token: "transition-[transform]",
            properties: "translate, rotate, scale",
          },
        },
      ],
    },
    {
      code: '<div className="md:transition-[transform,scale] md:focus:translate-x-full md:hover:scale-105"/>',
      errors: [missing],
    },
    {
      code: 'h.input.class("motion-safe:transition-[transform] motion-reduce:transition-none focus:scale-[1.01]")',
      errors: [missing],
    },
    {
      code: '<div className={cn("[transition-property:transform]",open && "hover:scale-90")}/>',
      errors: [missing],
    },
    {
      code: 'import {Toggle} from "effect/ui/kit"; Toggle(h,{}).class("transition-[transform] active:scale-95")',
      errors: [missing],
    },
  ],
})
