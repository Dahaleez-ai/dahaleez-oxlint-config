import { ruleTester } from "../../../../test/rule-tester.ts"
import { minmaxFrTracks } from "./minmax-fr-tracks.ts"

const errors = [{ messageId: "track" }]
ruleTester("tsx").run("minmax-fr-tracks", minmaxFrTracks, {
  valid: [
    'h.div.class(layout).class("grid grid-cols-[1fr]").children(h.p.children(title))',
    '<div className="grid grid-cols-[1fr]"><p hidden>{label}</p></div>',
    '<div className="grid grid-cols-[1fr]" classList={flags}><p>{title}</p></div>',
    '<div className="grid grid-cols-[1fr_auto]"/>',
    '<div className="grid grid-cols-[1fr_auto]"><div>short</div><p>{title}</p></div>',
    '<div className="grid grid-cols-[auto_1fr]"><p>{title}</p></div>',
    '<div className="grid grid-cols-[minmax(0,1fr)_1fr]"><p>{title}</p></div>',
    '<div className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))]"><p>{title}</p></div>',
    '<div className="grid grid-cols-[1fr,1fr]"><p>{title}</p></div>',
    '<div className="grid grid-rows-[1fr] grid-cols-2"><p>{title}</p></div>',
    '<div className="grid grid-cols-[1fr]"><p>spaces keep text short</p></div>',
    '<div className="grid grid-cols-[1fr]"><p className="truncate">{title}</p></div>',
    '<div className="grid grid-cols-[1fr]"><p className="min-w-0">{title}</p></div>',
    '<div className="grid grid-cols-[1fr] *:min-w-0"><p>{title}</p></div>',
    '<div className="grid grid-cols-[1fr]"><p className="col-span-2">{title}</p></div>',
    '<div className="grid grid-cols-[1fr]"><p className={styles}>{title}</p></div>',
    '<div className="grid grid-cols-[1fr]"><Label>{title}</Label></div>',
    '<div className="grid grid-cols-[1fr]"><p>{getCount()}</p></div>',
    '<div className="grid grid-cols-[1fr]"><p>{items.length}</p></div>',
    '<div className="grid grid-cols-[1fr]">{show && <p>{title}</p>}</div>',
    '<div className="grid grid-cols-[1fr]"><div className="hidden"/><p>{title}</p></div>',
    '<div className="overflow-x-auto"><div className="grid grid-cols-[1fr]"><p>{title}</p></div></div>',
    '<div className="grid-cols-[1fr]"><p>{title}</p></div>',
    '<div className="grid grid-cols-[1fr]" {...props}><p>{title}</p></div>',
    'h.div.class("grid grid-cols-[1fr]").children(h.p.class("overflow-hidden").children(title))',
    'h.div.class("grid grid-cols-[1fr] overflow-x-auto").children(h.p.children(title))',
    'const h=local; h.div.class("grid grid-cols-[1fr]").children(h.p.children(title))',
  ],
  invalid: [
    {
      code: '<div className="grid grid-cols-[auto_1fr]"><span>Name</span><p>{person.name}</p></div>',
      errors,
    },
    {
      code: '<div className="grid md:grid-cols-[1.5fr_minmax(0,1fr)]"><p>{label}</p></div>',
      errors,
    },
    {
      code: '<div className="grid grid-cols-[repeat(2,1fr)]"><p>https://example.org</p></div>',
      errors,
    },
    {
      code: '<div className="grid [grid-template-columns:10rem_2fr]"><div/><p>1234567890123456</p></div>',
      errors,
    },
    {
      code: 'const cls="grid grid-cols-[1fr]"; <><div className={cls}><p>{first}</p></div><div className={cls}><p>{second}</p></div></>',
      errors,
    },
    {
      code: 'h.div.class("inline-grid grid-cols-[1fr]").children(h.span.children(title))',
      errors,
    },
    {
      code: 'h.div.class("grid grid-cols-[auto_1fr]").children(h.span.children("ID"),h.p.children("0123456789abcdef"))',
      errors,
    },
  ],
})
