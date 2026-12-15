import { ruleTester } from "../../../../test/rule-tester.ts"
import { noHiddenLiveRegion } from "./no-hidden-live-region.ts"

const errors = [{ messageId: "hidden" }]

ruleTester("tsx").run("no-hidden-live-region", noHiddenLiveRegion, {
  valid: [
    '<div className="invisible"><span className="visible" role="status"/></div>',
    '<div style={{visibility:"hidden"}}><span style={{visibility:"visible"}} role="status"/></div>',
    'h.div.class(show && "hidden").class("mt-2").attr("role","status")',
    '<div role="status" className="sr-only">تم الحفظ</div>',
    '<div aria-live="polite" aria-hidden="false" hidden={false}/>',
    '<div role="alert" aria-live="off" hidden/>',
    '<div role="status" aria-live={priority} hidden/>',
    '<div role="timer" hidden/>',
    '<div role="status" className="hidden md:block"/>',
    '<div role="status" className={show ? "block" : "hidden"}/>',
    '<div role="status" hidden={hidden}/>',
    '<div aria-hidden={hide}><div role="status"/></div>',
    '<div aria-hidden><Portal><div role="status"/></Portal></div>',
    '<div inert><span role="status" hidden/></div>',
    '<div role="status" {...props} hidden/>',
    '<Region hidden aria-live="polite"/>',
    'h.div.class("sr-only").attr("aria-live","assertive")',
    'h.div.attr("role",role).class("hidden")',
  ],
  invalid: [
    {
      code: '<div className="hidden"><div className="visible" role="status"/></div>',
      errors,
    },
    { code: '<span aria-live="polite" hidden/>', errors },
    { code: '<div aria-hidden><div role="alert">Error</div></div>', errors },
    { code: '<div className="invisible"><span role="log"/></div>', errors },
    { code: '<div role="status" style={{ display: "none" }}>تم</div>', errors },
    {
      code: 'const hide = "hidden"; <p className={hide} aria-live="assertive"/>',
      errors,
    },
    {
      code: 'h.div.class("hidden").children(h.p.attr("role","status").children("تم"))',
      errors,
    },
    {
      code: 'h.span.attrs({"aria-live":"polite","aria-hidden":"true"})',
      errors,
    },
  ],
})
