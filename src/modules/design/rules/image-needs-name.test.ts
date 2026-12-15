import { ruleTester } from "../../../../test/rule-tester.ts"
import { imageNeedsName } from "./image-needs-name.ts"

const errors = [{ messageId: "name" }]
ruleTester("tsx").run("image-needs-name", imageNeedsName, {
  valid: [
    '<div style={{display:"none"}}><svg role="img"/></div>',
    '<div aria-hidden={hidden}><svg role="img"/></div>',
    '<div {...props}><svg role="img"/></div>',
    '<div style={style}><svg role="img"/></div>',
    '<img role="img"/>',
    '<input type="image" role="img"/>',
    '<object role="img"/>',
    '<area role="img"/>',
    "<svg/>",
    '<svg role="presentation"/>',
    "<svg role={role}/>",
    '<svg role="img" aria-label="Wallet"/>',
    '<svg role="graphics-symbol" aria-labelledby="mark"/>',
    '<svg role="img" title={title}/>',
    '<svg role="img"><title>Wallet</title></svg>',
    '<svg role="img"><title>{label}</title></svg>',
    '<svg role="img">{children}</svg>',
    '<svg role="img"><Title/></svg>',
    '<svg role="img" {...props}/>',
    '<svg role="img" aria-hidden={decorative}/>',
    '<div hidden><svg role="img"/></div>',
    '<div inert><span role="img"/></div>',
    '<section className="hidden"><svg role="img"/></section>',
    '<div aria-hidden="true"><div><svg role="img"/></div></div>',
    '<Logo role="img"/>',
    '<Icon asChild><svg role="img"/></Icon>',
    '<Toolbar render={<svg role="img"/>}/>',
    'h.svg.attr("role","img").children(h.title.children("Balance"))',
    'h.svg.attrs({role:"img","aria-label":label})',
    'h.div.attr("aria-hidden",true).children(h.svg.attr("role","img"))',
    'h.svg.attrs(props).attr("role","img")',
    'const h=local; h.svg.attr("role","img")',
  ],
  invalid: [
    { code: '<svg role="img"><path d="M0 0"/></svg>', errors },
    { code: '<span role="img">★</span>', errors },
    { code: '<div role="image" aria-label=" "/>', errors },
    {
      code: '<svg role="graphics-document"><desc>Revenue</desc></svg>',
      errors,
    },
    {
      code: '<svg role="graphics-symbol" aria-hidden="false" alt="star"/>',
      errors,
    },
    {
      code: 'const role="img"; <div hidden={false}><svg role={role}><title> </title></svg></div>',
      errors,
    },
    {
      code: 'h.svg.attr("role","img").children(h.path.attr("d","M0 0"))',
      errors,
    },
    { code: 'h.div.attrs({role:"img",title:""})', errors },
  ],
})
