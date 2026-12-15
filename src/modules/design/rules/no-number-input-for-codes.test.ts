import { ruleTester } from "../../../../test/rule-tester.ts"
import { noNumberInputForCodes } from "./no-number-input-for-codes.ts"

const errors = [{ messageId: "code" }]

ruleTester("tsx").run("no-number-input-for-codes", noNumberInputForCodes, {
  valid: [
    '<input type="number" name="quantity"/>',
    '<input type="number" name="phoneCount"/>',
    '<input type="number" name="shippingCost"/>',
    '<input type="number" name="code"/>',
    '<input type="text" name="otp" inputMode="numeric"/>',
    '<input type="tel" autoComplete="tel"/>',
    '<input type="number" name={name} autoComplete={hint}/>',
    '<input type={type} name="zip"/>',
    '<input type="number" {...props} name="otp"/>',
    'import {input as Field} from "ui"; <Field type="number" name="pin"/>',
    'h.input.attr("type","number").attr("name","price")',
    'function form(){const h=api;return h.input.attrs({type:"number", name:"otp"})}',
  ],
  invalid: [
    {
      code: '<input type="number" autoComplete="one-time-code"/>',
      errors: [{ messageId: "code", line: 1, column: 12 }],
    },
    {
      code: '<input type="number" autoComplete="section-order billing cc-number"/>',
      errors,
    },
    { code: '<input type="NUMBER" name="postalCode"/>', errors },
    { code: '<input type="number" id="credit-card-number"/>', errors },
    { code: '<input type="number" aria-label="رقم الجوال"/>', errors },
    {
      code: 'const props={type:"number",name:"verification_code"}; <input {...props}/>',
      errors,
    },
    {
      code: 'h.input.attr("type","number").attr("autocomplete","tel")',
      errors,
    },
    { code: 'h.input.attrs({type:"number",placeholder:"رمز التحقق"})', errors },
  ],
})
