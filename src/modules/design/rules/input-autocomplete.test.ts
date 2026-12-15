import { ruleTester } from "../../../../test/rule-tester.ts"
import { inputAutocomplete } from "./input-autocomplete.ts"

const errors = [{ messageId: "autocomplete" }]

ruleTester("tsx").run("input-autocomplete", inputAutocomplete, {
  valid: [
    '<input type="email" name="email" autoComplete="email"/>',
    '<input type="tel" name="phone" autocomplete="off"/>',
    '<input type="password" name="password" autoComplete={purpose}/>',
    '<input type="text" name="email"/>',
    '<input type="email" name="recipientEmail"/>',
    '<input type="email" name={name} id="email"/>',
    '<input type="password" name="apiKey"/>',
    '<input type="password"/>',
    '<input type="tel" id="phone" readOnly/>',
    '<input type="email" name="email" disabled/>',
    '<input type="email" name="email" {...attributes}/>',
    '<form autoComplete="off"><input type="password" name="password"/></form>',
    '<input type={type} name="phone"/>',
    '<Field type="email" name="email"/>',
    'h.input.attrs({type:"email",name:"email",autocomplete:"email"})',
    'h.input.attrs({type:"email",name:"email"}).attr("readonly","")',
  ],
  invalid: [
    {
      code: '<input type="email" name="email" aria-label="البريد الإلكتروني"/>',
      errors,
    },
    { code: '<input type="tel" id="phoneNumber"/>', errors },
    { code: '<input type="password" name="password"/>', errors },
    {
      code: 'const kind="password"; <input type={kind} name="current_password"/>',
      errors,
    },
    { code: 'h.input.attrs({type:"password", name:"new-password"})', errors },
    { code: 'h.input.attr("type","tel").attr("name","mobile")', errors },
  ],
})
