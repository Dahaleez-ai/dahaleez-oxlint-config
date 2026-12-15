import { ruleTester } from "../../../../test/rule-tester.ts"
import { overlayFitsViewport } from "./overlay-fits-viewport.ts"

const errors = [{ messageId: "viewport" }]
ruleTester("tsx").run("overlay-fits-viewport", overlayFitsViewport, {
  valid: [
    'h.div.class(extra).class("fixed inset-0 grid place-items-center").children(children)',
    '<dialog className="fixed top-1/2 -translate-y-1/2">{children}</dialog>',
    '<Panel className="fixed top-1/2 -translate-y-1/2">{children}</Panel>',
    '<div className="fixed top-1/2 -translate-y-1/2">Saved</div>',
    '<div className="fixed top-1/2 -translate-y-1/2"><svg/></div>',
    '<div className="fixed top-1/2 -translate-y-1/2" />',
    '<div className="fixed top-1/2 -translate-y-1/2 max-h-dvh">{children}</div>',
    '<div className="fixed top-1/2 -translate-y-1/2 md:max-h-80">{children}</div>',
    '<div className="fixed top-1/2 -translate-y-1/2 bottom-0">{children}</div>',
    '<div className="fixed top-1/2 -translate-y-1/2 pointer-events-none">{children}</div>',
    '<div className="fixed top-1/2 -translate-y-1/2" style={style}>{children}</div>',
    '<div className="fixed top-1/2 -translate-y-1/2" {...props}>{children}</div>',
    '<div className="fixed top-1/2 -translate-x-1/2">{children}</div>',
    '<div className="md:fixed top-1/2 -translate-y-1/2">{children}</div>',
    '<div className="fixed inset-0 flex justify-center">{children}</div>',
    '<div className="fixed inset-0 flex flex-col items-center">{children}</div>',
    '<div className="fixed inset-0 flex items-center-safe overflow-y-auto">{children}</div>',
    '<div className="fixed inset-0 flex items-center"><section className="max-h-dvh">{children}</section></div>',
    '<div className="fixed inset-0 flex items-center"><section className={classes}>{children}</section></div>',
    '<div className="fixed inset-0 grid place-items-center"><Panel>{children}</Panel></div>',
    '<div className={open ? "fixed inset-0" : "grid place-items-center"}>{children}</div>',
    'h.div.class("fixed inset-0 grid place-items-center overflow-auto").children(children)',
    'h.div.class("fixed top-1/2 -translate-y-1/2").children(h.section.class("h-40").children(children))',
    'const h=local; h.div.class("fixed inset-0 grid place-items-center").children(children)',
  ],
  invalid: [
    {
      code: '<div className="fixed top-1/2 -translate-y-1/2">{children}</div>',
      errors,
    },
    {
      code: '<section className="fixed top-[50%] translate-y-[-50%]"><form><p>Continue</p></form></section>',
      errors,
    },
    {
      code: '<div className="fixed inset-0 grid place-items-center">{props.children}</div>',
      errors,
    },
    {
      code: '<div className="fixed inset-0 flex items-center overflow-x-auto"><section>{children}</section></div>',
      errors,
    },
    {
      code: 'h.div.class("fixed inset-y-0 flex flex-col justify-center").children(children)',
      errors,
    },
    {
      code: 'h.section.class("fixed top-1/2 -translate-1/2").children(h.div.children(children))',
      errors,
    },
  ],
})
