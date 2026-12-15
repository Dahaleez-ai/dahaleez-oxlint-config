import { ruleTester } from "../../../../test/rule-tester.ts"
import { stableLiveRegion } from "./stable-live-region.ts"

const errors = [{ messageId: "mount" }]

ruleTester("tsx").run("stable-live-region", stableLiveRegion, {
  valid: [
    '<div role="status">{saved && "تم الحفظ"}</div>',
    '<main>{error && <div role="alert">Error</div>}</main>',
    'show && <div aria-live="assertive">Error</div>',
    'show && <div role="status" aria-live="off">Paused</div>',
    "show && <div aria-live={live}>Saved</div>",
    'show && <div role="status"/>',
    'show && <div role="status" hidden>Saved</div>',
    'show ? <div role="status">Done</div> : <div role="status">Saving</div>',
    'true && <div role="status">Done</div>',
    'show && <div role="status" {...attrs}>Done</div>',
    'show && <Status role="status">Done</Status>',
    'h.p.attr("aria-live","polite").children(show ? "Done" : "")',
    'show && h.div.attr("role","alert").children(error)',
  ],
  invalid: [
    {
      code: '<main>{saved && <span role="status">تم الحفظ</span>}</main>',
      errors,
    },
    { code: 'ready ? <div aria-live="polite">{message}</div> : null', errors },
    { code: 'error ? null : <span role="status">Ready</span>', errors },
    {
      code: 'h.main.children(done && h.p.attr("role","status").children("Done"))',
      errors,
    },
    {
      code: 'show ? h.div.attr("aria-live","polite").children(message) : undefined',
      errors,
    },
  ],
})
