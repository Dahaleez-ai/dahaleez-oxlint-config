import { ruleTester } from "../../../../test/rule-tester.ts"
import { noSquashedIcons } from "./no-squashed-icons.ts"

const errors = [{ messageId: "shrink" }]
ruleTester("tsx").run("no-squashed-icons", noSquashedIcons, {
  valid: [
    'h.div.class("flex").children(h.svg.class(extra, "size-4"),title)',
    '<div className="flex"><svg/><p hidden>{name}</p></div>',
    '<div className="flex"><svg/><span>Save</span></div>',
    '<div className="flex"><svg/><span>{items.length}</span></div>',
    '<div className="flex"><svg/><span>{formatCount(total)}</span></div>',
    '<div className="flex"><svg className="shrink-0"/>{title}</div>',
    '<div className="flex"><svg className="flex-none"/><span>{title}</span></div>',
    '<div className="flex"><svg className="min-w-5"/><span>{title}</span></div>',
    '<div className="flex"><svg/><span className="flex-1 truncate">{title}</span></div>',
    '<div className="flex"><svg/><span className="basis-0">{title}</span></div>',
    '<div className="flex"><svg/><span className="sr-only">{title}</span></div>',
    '<div className="flex"><svg/><span className="absolute">{title}</span></div>',
    '<div className="flex"><svg/><span className={style}>{title}</span></div>',
    '<div className="flex"><svg {...props}/><p>{title}</p></div>',
    '<div className="flex"><svg style={{flexShrink:0}}/>{title}</div>',
    '<div className="flex [&_svg]:shrink-0"><svg/>{title}</div>',
    '<div className="flex flex-col"><svg/>{title}</div>',
    '<div className="flex flex-wrap"><svg/>{title}</div>',
    '<div className="flex">{ok ? <svg/> : <span>{title}</span>}</div>',
    '<div className={ok ? "flex" : "grid"}><svg/>{title}</div>',
    '<div className="flex"><Icon/>{title}</div>',
    '<div className="flex"><img/>{title}</div>',
    '<div className="flex"><input type="text"/>{title}</div>',
    '<div className="flex"><span><svg/></span>{title}</div>',
    'h.div.class("flex").children(h.svg.class("shrink-0"),h.p.children(title))',
    'h.div.class("flex").children(h.svg,h.p.class("w-24").children(title))',
    'const h=local; h.div.class("flex").children(h.svg,h.p.children(title))',
  ],
  invalid: [
    {
      code: '<div className="flex shrink-0"><svg/><p>{title}</p></div>',
      errors,
    },
    {
      code: '<div className="flex"><svg className="size-4"/><span>{user.name}</span></div>',
      errors,
    },
    {
      code: '<label className="inline-flex"><input type="checkbox"/>Enable notifications</label>',
      errors,
    },
    {
      code: '<div className="flex flex-row-reverse"><svg/>{title}</div>',
      errors,
    },
    {
      code: 'h.div.class("flex").children(h.svg.class("size-5"),h.p.children(text))',
      errors,
    },
    {
      code: 'h.label.class("inline-flex").children(h.input.attr("type","checkbox"),"Use automatic renewal")',
      errors,
    },
  ],
})
