import { ruleTester } from "../../../../test/rule-tester.ts"
import { noTransitionAll } from "./no-transition-all.ts"

const all = { messageId: "all" }
const style = { messageId: "style" }

ruleTester("tsx").run("no-transition-all", noTransitionAll, {
  valid: [
    '<div className="transition transition-colors transition-none transition-[opacity,translate]"/>',
    'h.div.class("[transition:opacity_150ms] transition-[var(--props,_all)]")',
    '<motion.div transition="all 150ms" style={{"--transition":"all 1s"}}/>',
    '<div style={{transition:"opacity 1s cubic-bezier(0,0,1,1), color 1s var(--all)"}}/>',
    'h.div.style({transition:"var(--props, all) 1s"})',
    "<div style={{transition:settings,transitionProperty:key}}/>",
    '<div style={{transition:"all 1s", ...other}}/>',
    '<div style={{transition:"all 1s", [field]:value}}/>',
    'h.div.style({transition:"all 1s",transitionProperty:"opacity"})',
    "<div className={`transition-all${suffix}`}/>",
    'const h=other; h.button.class("transition-all").style({transition:"all"})',
    'const card = { transition:"all 200ms" }',
  ],
  invalid: [
    {
      code: '<div className="motion-safe:transition-all!"/>',
      errors: [{ ...all, data: { token: "motion-safe:transition-all!" } }],
    },
    {
      code: 'h.div.class("transition-[opacity,all] [transition:all_150ms_ease]")',
      errors: [all, all],
    },
    {
      code: '<Panel iconClassName="[transition-property:all]"/>',
      errors: [all],
    },
    {
      code: '<div style={{transition:"opacity 1s, 200ms all ease-in"}}/>',
      errors: [{ ...style, data: { property: "transition" } }],
    },
    {
      code: 'h.div.attrs({style:{transitionProperty:"all"}})',
      errors: [style],
    },
    {
      code: "<div style={{transition:`all ${duration}ms`}}/>",
      errors: [style],
    },
    {
      code: 'const card = {"transition-property":"all"}; h.div.style(card); h.div.style(card)',
      errors: [style],
    },
    {
      code: '<div style={ok ? {transition:"all 1s"} : undefined}/>',
      errors: [style],
    },
    {
      code: 'import * as Kit from "effect/ui/kit"; Kit.Toggle(h,{}).class("transition-all")',
      errors: [all],
    },
    {
      code: 'const cardClasses = "transition-all"; h.div.class(cardClasses)',
      errors: [all],
    },
  ],
})
