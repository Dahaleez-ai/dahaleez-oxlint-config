import { ruleTester } from "../../../../test/rule-tester.ts"
import { iconSwap } from "./icon-swap.ts"

const alias = 'import { Toggle as T } from "effect/ui/kit"; '
const kit = 'import * as Kit from "effect/ui/kit"; '
const options = [
  { components: [{ from: "effect/ui/kit", name: "Toggle", iconSwap: true }] },
]
const issue = { messageId: "iconSwap" }

ruleTester("tsx").run("icon-swap", iconSwap, {
  valid: [
    {
      code: `${alias}function Demo(T){ return <T>{on ? <img/> : <svg/>}</T> }`,
      options,
    },
    "<button>{on ? <svg/> : <img/>}</button>",
    { code: `${alias}<T>{on ? <svg/> : <svg/>}</T>`, options },
    { code: `${alias}<T>{on ? <LocalIcon/> : <OtherIcon/>}</T>`, options },
    {
      code: `${
        alias
      }<T className="motion-safe:transition-opacity">{on ? <img/> : <svg/>}</T>`,
      options,
    },
    {
      code: `${
        alias
      }<T className="transition-transform motion-reduce:transition-none">{on ? <img/> : <svg/>}</T>`,
      options,
    },
    { code: `${alias}<T icon={dynamic}/>`, options },
    { code: `${alias}<T>{on ? "On" : "Off"}</T>`, options },
    {
      code: `${alias}<T className={dynamic}>{on ? <img/> : <svg/>}</T>`,
      options,
    },
  ],
  invalid: [
    {
      code: `${alias}import {CheckIcon, CopyIcon} from "icons"; T(h,{}).children(on ? CheckIcon(h,{}).class("size-4") : CopyIcon(h,{}).class("size-4"))`,
      options,
      errors: [issue],
    },
    {
      code: `${alias}T(h,{}).children(on ? h.svg.class("size-4") : h.svg.class("size-6"))`,
      options,
      errors: [issue],
    },
    {
      code: `${
        alias
      }import { CheckIcon as A, AddIcon as B } from "icons"; <T>{on ? <A/> : <B/>}</T>`,
      options,
      errors: [issue],
    },
    {
      code: `${alias}<T className="transition-opacity">{on ? <img/> : <svg/>}</T>`,
      options,
      errors: [issue],
    },
    {
      code: `${kit}Kit.Toggle(h,{icon:on?"check":"plus"})`,
      options,
      errors: [issue],
    },
    {
      code: `${
        alias
      }import * as Icons from "icons"; <T>{on ? <Icons.AddIcon/> : <Icons.CheckIcon/>}</T>`,
      options,
      errors: [issue],
    },
  ],
})
