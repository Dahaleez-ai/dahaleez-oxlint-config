import { ruleTester } from "../../../../test/rule-tester.ts"
import { validTransitionList } from "./valid-transition-list.ts"

const list = { messageId: "list" }
const property = { messageId: "property" }

ruleTester("tsx").run("valid-transition-list", validTransitionList, {
  valid: [
    'h.button.class("transition-[none] will-change-[auto] transition-[inherit]")',
    '<div className="transition-[opacity,transform] will-change-[contents,scroll-position]"/>',
    'h.button.class("transition-[opacity,_background-color] transition-[var(--props,_scale)]")',
    '<div className="transition-[--spinner,-webkit-mask-position] will-change-[filter,backdrop-filter]"/>',
    'h.div.attrs({class:"transition-[grid-template-rows] transition-[future-css-name]"})',
    'const h=other; h.div.class("transition-[colors]")',
    "<div className={`transition-[${key},colors]`}/>",
    "<div className={`transition-[colors]${suffix}`}/>",
    'const note = "will-change-[colors]"',
    '<div className={cn(flag==="transition-[colors]" && "transition-colors")}/>',
  ],
  invalid: [
    {
      code: 'h.div.class("transition-[none,opacity] will-change-[auto,transform]")',
      errors: [{ messageId: "keyword" }, { messageId: "keyword" }],
    },
    {
      code: '<div className="transition-[opcaity,transform] will-change-[backgroundColor]"/>',
      errors: [property, property],
    },
    {
      code: '<div className="p-3 md:hover:transition-[opacity, transform]! flex"/>',
      errors: [
        {
          ...list,
          data: { token: "md:hover:transition-[opacity, transform]!" },
        },
      ],
    },
    {
      code: 'h.button.class("will-change-[transform, opacity]")',
      errors: [list],
    },
    {
      code: '<Icon iconClassName="transition-[transform,colors]"/>',
      errors: [
        {
          ...property,
          data: {
            token: "transition-[transform,colors]",
            name: "colors",
            replacement: "color,background-color,border-color",
          },
        },
      ],
    },
    {
      code: 'h.div.attrs({class:"will-change-[trasnform] transition-[opacity,,scale]"})',
      errors: [property, list],
    },
    {
      code: '<div className={on ? "transition-[opacity_scale]" : "[transition-property:shadow]"}/>',
      errors: [list, property],
    },
    {
      code: 'const cardClasses = "transition-[scale,]"; h.div.class(cardClasses)',
      errors: [list],
    },
    {
      code: 'import {Toggle} from "effect/ui/kit"; Toggle(h,{}).class("will-change-[opactiy]")',
      errors: [property],
    },
  ],
})
