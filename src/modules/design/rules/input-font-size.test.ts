import { ruleTester } from "../../../../test/rule-tester.ts"
import { inputFontSize } from "./input-font-size.ts"

const size = { messageId: "size" }
ruleTester("tsx").run("input-font-size", inputFontSize, {
  valid: [
    '<input className="text-sm max-sm:text-base"/>',
    '<input className="text-xs" style={{fontSize: unknown}}/>',
    '<input className="text-[16px] md:text-sm"/>',
    'h.textarea.class("text-base lg:text-xs")',
    'h.input.attr("type","checkbox").class("text-xs")',
    'const kind="radio"; <input type={kind} className="text-xs"/>',
    '<input type={kind} className="text-xs"/>',
    '<input className="text-[var(--size)]"/>',
    '<input {...props} className="text-sm"/>',
    'h.input.style({fontSize:16}).class("text-sm")',
    'const h=local; h.input.class("text-xs")',
    'import { TextInput as Input } from "ui"; <Input className="text-xs"/>',
    { code: 'h.input.class("text-sm")', options: [{ minPx: 14 }] },
  ],
  invalid: [
    { code: 'h.textarea.class("[font-size:15px]")', errors: [size] },
    {
      code: 'const text="text-sm"; h.input.class(text); h.textarea.class(text)',
      errors: [size],
    },
    {
      code: '<input className="text-xs" style={{width: value}}/>',
      errors: [size],
    },
    {
      code: '<input className="text-[15px] md:text-base"/>',
      errors: [{ ...size, data: { minPx: 16 }, line: 1, column: 17 }],
    },
    { code: 'h.input.attr("type","email").class("text-sm/6")', errors: [size] },
    {
      code: 'const value="text-xs"; <textarea className={value}/>',
      errors: [size],
    },
    { code: 'h.textarea.class("max-sm:text-[0.9375rem]")', errors: [size] },
    {
      code: "const style={fontSize:15}; <input style={style}/>",
      errors: [size],
    },
    { code: 'h.input.style({"font-size":"15px"})', errors: [size] },
    {
      code: '<input className="text-base"/>',
      options: [{ minPx: 17 }],
      errors: [{ ...size, data: { minPx: 17 } }],
    },
  ],
})
