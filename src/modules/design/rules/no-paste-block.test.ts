import { ruleTester } from "../../../../test/rule-tester.ts"
import { noPasteBlock } from "./no-paste-block.ts"

const errors = [{ messageId: "paste" }]

ruleTester("tsx").run("no-paste-block", noPasteBlock, {
  valid: [
    'h.input.on("paste","Pasted",{preventDefault:true,preventDefault:false})',
    "<input onPaste={function* (e) {e.preventDefault()}}/>",
    "<input onPaste={e=>e.stopPropagation()}/>",
    "<input onPaste={e=>other.preventDefault()}/>",
    "<input onPaste={e=>{if(invalid)e.preventDefault()}}/>",
    '<input onPaste={e=>{e.preventDefault(); insert(e.clipboardData.getData("text"))}}/>',
    "<input onPaste={e=>{e.preventDefault(); replaceSelection()}}/>",
    "<input onPaste={e=>()=>e.preventDefault()}/>",
    "<input onPaste={handlePaste}/>",
    "<input onPaste={e=>e.preventDefault()} {...attrs}/>",
    "<input readOnly onPaste={e=>e.preventDefault()}/>",
    "<input disabled={disabled} onPaste={e=>e.preventDefault()}/>",
    '<input type="checkbox" onPaste={e=>e.preventDefault()}/>',
    "<input type={type} onPaste={e=>e.preventDefault()}/>",
    "<Field onPaste={e=>e.preventDefault()}/>",
    'h.input.on("paste", ({text})=>save(text), {preventDefault:true})',
    'h.input.on("paste", () => undefined, {preventDefault:true})',
    'h.input.on("paste","Pasted",{preventDefault:cancel})',
    'h.input.on("paste","Pasted",{preventDefault:true}).on("paste",allow)',
    'h.input.on("paste","Pasted",{preventDefault:true,...options})',
    'h.input.on("paste","Pasted")',
  ],
  invalid: [
    {
      code: '<input type="password" onPaste={e=>e.preventDefault()}/>',
      errors,
    },
    {
      code: "<textarea onPasteCapture={event=>{event.stopPropagation();event.preventDefault()}}/>",
      errors,
    },
    {
      code: "const block=(e)=>{return e.preventDefault()}; <input onPaste={block}/>",
      errors,
    },
    {
      code: 'function cancel(e){e.preventDefault(); e.stopPropagation()} <input aria-label="رمز التحقق" onPaste={cancel}/>',
      errors,
    },
    { code: 'h.input.on("paste","Blocked",{preventDefault:true})', errors },
    {
      code: 'const options={preventDefault:true}; h.textarea.on("paste",()=>"Blocked",options).class("field")',
      errors,
    },
  ],
})
