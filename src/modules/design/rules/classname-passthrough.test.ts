import { ruleTester } from "../../../../test/rule-tester.ts"
import { classnamePassthrough } from "./classname-passthrough.ts"

const filename = "src/ui.tsx"
const componentEntries = { "@ui": "./src/ui.tsx" }
const options = [
  {
    componentEntries,
    components: [
      { name: "Button", from: "@ui", allowRestyling: true },
      { name: "Link", from: "@ui", allowClassGroups: ["layout"] },
      { name: "default", from: "@ui", allowUtilities: ["flex"] },
      { name: "Label", from: "@ui", allowStyle: true },
      { name: "Card", from: "@other", allowRestyling: true },
    ],
  },
]
const entry = { filename, options }
const dropped = { messageId: "dropped" }
const button = "export function Button({className}) {return <button/>}"

ruleTester("tsx").run("classname-passthrough", classnamePassthrough, {
  valid: [
    { code: button, filename },
    { code: button, filename: "test/ui.tsx", options },
    ...[
      "export function Card({className}) {return <div/>}",
      "export function Label({className}) {return <label/>}",
      "export function Button({className}:{className?:never}) {return <button/>}",
      "export function Button(props:{className?:undefined}) {return <button/>}",
      "export function Button({className}) {return <button {...arguments[0]}/>}",
      "function Button({className}) {return <button/>}",
      "export const Button = ({className}) => <button className={className}/>",
      "export const Button = ({className: styles}) => <button className={cn(base, styles)}/>",
      "export const Button = ({className = ''}) => <button className={className}/>",
      "export const Button = ({children, ...rest}: {className:string,children:Node}) => <button {...rest}>{children}</button>",
      "export const Button = (props: {className:string}) => <button {...props}/>",
      "export const Button = (props: {className:string}) => <button className={props.className}/>",
      "export const Button = (props: {className:string}) => <button className={props[key]}/>",
      "export const Button = (props: {className:string}) => build(props)",
      "export const Button = ({children}) => <button>{children}</button>",
      "export const Button = (h, {class: cls}) => h.button.class(cls)",
      "export function Button({className}) {return <button>{items.map(() => <span className={className}/>)}</button>}",
    ].map((code) => ({ ...entry, code })),
  ],
  invalid: [
    {
      ...entry,
      code: button,
      errors: [{ ...dropped, data: { prop: "className", name: "Button" } }],
    },
    {
      ...entry,
      code: "export const Button = ({className: styles = '',...rest}) => <button {...rest}/>",
      errors: [dropped],
    },
    {
      ...entry,
      code: "export const Button = (props: {className?:string,children:Node}) => <button>{props.children}</button>",
      errors: [dropped],
    },
    {
      ...entry,
      code: "interface Props {className?:string,children:Node}; export const Link = ({children}:Props) => <a>{children}</a>",
      errors: [dropped],
    },
    {
      ...entry,
      code: "export default function Item(h,{class:styles}) {return h.button.class('fixed')}",
      errors: [dropped],
    },
    {
      ...entry,
      code: "export const Button = ({className}) => <button>{items.map(className => <span className={className}/>)}</button>",
      errors: [dropped],
    },
  ],
})
