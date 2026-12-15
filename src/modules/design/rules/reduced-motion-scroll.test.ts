import { ruleTester } from "../../../../test/rule-tester.ts"
import { reducedMotionScroll } from "./reduced-motion-scroll.ts"

const scroll = { messageId: "scroll" }

ruleTester("tsx").run("reduced-motion-scroll", reducedMotionScroll, {
  valid: [
    'window.scrollTo({top:0,behavior:"instant"})',
    'window.scrollBy({behavior:reduceMotion?"instant":"smooth"})',
    "window.scrollTo({behavior:policy})",
    'scrollTo({behavior:"smooth", ...options})',
    'window.scroll({behavior:"smooth", [key]: value})',
    'window.scroll({behavior:"smooth", behavior:"auto"})',
    'const scrollTo=custom; scrollTo({behavior:"smooth"})',
    'function run(window:Adapter){window.scrollTo({behavior:"smooth"})}',
    'api.scrollIntoView({behavior:"smooth"})',
    'function focus(panel:Panel){panel.scrollBy({behavior:"smooth"})}',
    'function focus(panel:HTMLElement | Panel){panel.scrollBy({behavior:"smooth"})}',
    'const ref=useRef<Scroller>(null); ref.current?.scrollIntoView({behavior:"smooth"})',
    'function render(useRef){ const ref=useRef<HTMLDivElement>(null); ref.current?.scrollIntoView({behavior:"smooth"}) }',
    'const document=store; document.querySelector("a")?.scrollIntoView({behavior:"smooth"})',
    'if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {window.scrollTo({behavior:"smooth"})}',
    'const mq = matchMedia("(prefers-reduced-motion: reduce)"); const muted = mq.matches; !muted && scrollTo({behavior:"smooth"})',
    'function run(){const stop=useReducedMotion(); if(stop){return} window.scrollBy({behavior:"smooth"})}',
    'prefersReducedMotion ? skip() : window.scroll({behavior:"smooth"})',
    'reduceMotion || scroll({behavior:"smooth"})',
    '<div className="scroll-smooth"/>',
    'h.div.class("scroll-smooth")',
  ],
  invalid: [
    {
      code: '<button onClick={()=>window.scrollTo({top:0,behavior:"smooth"})}/>',
      errors: [scroll],
    },
    {
      code: 'h.button.onClick(()=>scrollBy({behavior:"smooth",left:32}))',
      errors: [scroll],
    },
    {
      code: "window.scroll({ ...options, behavior:`smooth` })",
      errors: [scroll],
    },
    {
      code: 'function run(node: HTMLDivElement){node.scrollIntoView({behavior:"smooth"})}',
      errors: [scroll],
    },
    {
      code: 'function run(ref: React.RefObject<HTMLElement | null>){ref.current?.scrollIntoView({behavior:"smooth"})}',
      errors: [scroll],
    },
    {
      code: 'import {useRef as ref} from "react"; const panel = ref<HTMLDivElement>(null); panel.current?.scrollBy({behavior:"smooth"})',
      errors: [scroll],
    },
    {
      code: 'document.querySelector("#x")?.scrollIntoView({behavior:"smooth"})',
      errors: [scroll],
    },
    {
      code: 'const node=document.getElementById("item"); node?.scrollTo({behavior:"smooth"})',
      errors: [scroll],
    },
    {
      code: 'const behavior = "smooth"; document.body.scroll({behavior})',
      errors: [scroll],
    },
    {
      code: 'if(!reduceMotion) window.scrollTo({behavior:"smooth"}); window.scrollTo({behavior:"smooth"})',
      errors: [scroll],
    },
    {
      code: 'if(matchMedia("(min-width: 600px)").matches) scrollTo({behavior:"smooth"})',
      errors: [scroll],
    },
    {
      code: 'function run(){ if (ok) return; scrollTo({behavior:"smooth"}) }',
      errors: [scroll],
    },
    {
      code: 'globalThis.scrollTo({behavior:"smooth"}); window["scrollBy"]({["behavior"]:"smooth"})',
      errors: [scroll, scroll],
    },
  ],
})
