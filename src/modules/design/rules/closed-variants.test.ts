import { ruleTester } from "../../../../test/rule-tester.ts"
import { closedVariants } from "./closed-variants.ts"

const filename = "src/ui.tsx"
const componentEntries = { "@ui": "./src/ui.tsx" }
const variants = { tone: ["soft", "solid"], size: ["sm", "md"] }
const options = [
  {
    componentEntries,
    components: [
      { name: "Button", from: "@ui", variants },
      { name: "default", from: "@ui", variants },
      { name: "Link", from: "@other", variants },
      { name: "Label", from: "@ui" },
    ],
  },
]
const open = { messageId: "open" }
const button =
  "export function Button(props: {tone: string}) { return <button/> }"
const entry = { filename, options }

ruleTester("tsx").run("closed-variants", closedVariants, {
  valid: [
    { code: button, filename },
    { code: button, filename: "test/ui.tsx", options },
    {
      code: button,
      filename,
      options: [{ components: [{ name: "Button", from: "@ui", variants }] }],
    },
    ...[
      'export const Button = ({tone}: {tone?: "soft" | "solid"}) => <button/>',
      "export const Button = (props: {title:string, size: number}) => <button/>",
      "export const Label = (props: {size:string}) => <label/>",
      "export const Link = (props: {tone:string}) => <a/>",
      "function Button(props: {tone:string}) {return <button/>}",
      "export const Button = (props: {tone: string & Brand}) => <button/>",
      "export const Button = (props: {tone: Choice}) => <button/>",
      "export const Button: Component<Choices> = (props: {tone:string}) => <button/>",
      "type Props = {tone: string}; export function Button<Props>(props: Props){return <button/>}",
      "type Props = {tone: string} & {tone: 'soft'}; export function Button(props: Props){return <button/>}",
      "export function Button(props: {tone:'soft'}): Element; export function Button(props:{tone:string}) {return <button/>}",
      "export {Button} from './other'",
      "namespace UI { export function Button(props:{tone:string}) {return <button/>} }",
    ].map((code) => ({ ...entry, code })),
  ],
  invalid: [
    {
      ...entry,
      code: button,
      errors: [
        {
          ...open,
          data: { prop: "tone", name: "Button", choices: "soft, solid" },
        },
      ],
    },
    {
      ...entry,
      code: "export const Button = ({tone, size}: {tone?: string | null, size: string}) => <button/>",
      errors: [open, open],
    },
    {
      ...entry,
      code: "interface Props { readonly size?: string } export default function View(props:Props){return <button/>}",
      errors: [open],
    },
    {
      ...entry,
      code: 'type Props = {"tone": string}; export const Button = (h, {tone}:Props) => h.button.class(tone)',
      errors: [open],
    },
    {
      ...entry,
      code: 'export default (props:{size: ("sm" | string)}) => <button/>',
      errors: [open],
    },
  ],
})
