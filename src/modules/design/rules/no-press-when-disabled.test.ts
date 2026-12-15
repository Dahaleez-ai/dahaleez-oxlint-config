import { ruleTester } from "../../../../test/rule-tester.ts"
import { noPressWhenDisabled } from "./no-press-when-disabled.ts"

const press = { messageId: "press" }

ruleTester("tsx").run("no-press-when-disabled", noPressWhenDisabled, {
  valid: [
    'h.input.disabled(busy).class(!busy && "active:scale-95", "transition-transform")',
    'h.button.disabled(busy).class(extra).class("active:scale-90")',
    '<button className="active:scale-95"/>',
    '<button disabled={false} className="active:scale-95"/>',
    'const off=false; h.button.disabled(off).class("active:scale-95")',
    'h.button.disabled(undefined).class("active:scale-95")',
    '<button aria-disabled={busy} className="active:scale-95"/>',
    '<Button disabled className="active:scale-95"/>',
    '<button disabled {...other} className="active:scale-95"/>',
    '<button disabled className="enabled:active:scale-95 not-disabled:active:scale-90"/>',
    'h.button.disabled(true).class("active:scale-95","disabled:scale-100")',
    'h.button.class("active:scale-95 disabled:pointer-events-none").attr("disabled",true)',
    '<button disabled className="group-active:scale-95 active:scale-100 active:scale-[1.0]"/>',
    '<button disabled={busy} className={busy ? "opacity-50" : "active:scale-95"}/>',
    '<button disabled={busy} className={cn(!busy && "active:scale-95")}/>',
    '<button disabled className={cn("active:scale-95", getStyles())}/>',
    'h.input.disabled(true).class("active:scale-95",extra)',
    'h.input.disabled(true).class("active:scale-[var(--scale)]")',
    'const h=local; h.button.disabled(true).class("active:scale-95")',
  ],
  invalid: [
    {
      code: '<button disabled className="active:scale-95"/>',
      errors: [{ ...press, data: { token: "active:scale-95" } }],
    },
    {
      code: 'h.button.attr("disabled",busy).class("hover:active:scale-[.98]!")',
      errors: [press],
    },
    {
      code: '<input type="submit" disabled={busy} className={cn("transition-transform","active:scale-[96%]")}/>',
      errors: [press],
    },
    {
      code: 'h.input.attrs({class:"md:active:scale-105",disabled:true})',
      errors: [press],
    },
    {
      code: 'const feedback="active:scale-90"; h.button.class(feedback).disabled(true)',
      errors: [press],
    },
  ],
})
