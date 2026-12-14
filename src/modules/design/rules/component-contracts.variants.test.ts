import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { afterAll, beforeAll } from "vitest"

import { ruleTester } from "../../../../test/rule-tester.ts"
import { componentContracts } from "./component-contracts.ts"

const cwd = mkdtempSync(join(tmpdir(), "dahaleez-variants-"))
const from = "./actions.js"
const action = { name: "Action", from }
const view = { name: "View", from }
const options = [[action, view]]
const save = 'import { Action as Save } from "./actions.js"; '
const restyled = `${save}<Save className="px-4" />`

const file = `
  import { cva as define } from "class-variance-authority"
  import * as tokens from "tailwind-variants"
  import { cn as join } from "./utils"
  import { forwardRef as forward } from "react"
  const sizes = { sm: "p-1", "icon-lg": "p-4" } as const
  const style = define("flex", {
    variants: {
      size: sizes,
      variant: { primary: "bg-brand", quiet: "bg-muted" },
      hidden: { true: "hidden", false: "" },
    }
  })
  const unrelated = tokens.tv({ variants: { tone: { danger: "bg-red", success: "bg-green" } } })
  const Button = forward(({ size: scale = "sm", variant, className, ...rest }, ref) => {
    const classes = style({ size: scale, variant, hidden: false })
    return <button {...rest} ref={ref} className={join(classes, className)} />
  })
  export { Button as Action }
  export function View(h, props) {
    return h.button.class(unrelated({tone: props.intent})).children(props.label)
  }
  export const Mixed = ({size, tone}) => <button className={join(style({size}), unrelated({tone}))}/>
  export const Unrelated = (props) => service.class(style(props))
  export const Overridden = (props) => <button className={style(props)} className="p-2"/>
  export const Plain = ({size}) => <button />
  export const Data = ({size}) => <button data-size={style({size})}/>
  export const Fixed = (props) => <button className={style({size:"sm"})}/>
  export const Shadow = ({size, style}) => <button className={style({size})}/>
  export const Local = ({size}) => {
    const style = other
    return <button className={style({size})}/>
  }
  export const Unused = ({size}) => {
    const text = style({size})
    return <button className="plain"/>
  }
  export const Dynamic = ({size}) => <button className={style({size, ...more})}/>
  export const Masked = (props) => <button className={style({size: other.size})}/>
  export default (h, props) => h.button.attr("class", unrelated(props))
  throw new Error("must not execute")
`

beforeAll(() => {
  writeFileSync(join(cwd, "actions.tsx"), file)
  writeFileSync(
    join(cwd, "chip.tsx"),
    `
    import { cva as recipe } from "cva"
    const chip = recipe({ variants: { size: { sm: "", md: "" } } })
    export const Chip = ({ size }) => <span className={chip({size})}/>
  `
  )
  writeFileSync(join(cwd, "barrel.ts"), 'export { Action } from "./actions.js"')
  writeFileSync(
    join(cwd, "fake.tsx"),
    file.replace("class-variance-authority", "other")
  )
  writeFileSync(
    join(cwd, "duplicate.tsx"),
    `${file} export { Plain as Action }`
  )
  writeFileSync(
    join(cwd, "type.tsx"),
    file.replace("import { cva", "import type { cva")
  )
  writeFileSync(join(cwd, "invalid.tsx"), `${file} const broken =`)
  writeFileSync(
    join(cwd, "badge.tsx"),
    `
    import { tv as make } from "tailwind-variants"
    const badge = make({ variants: { size: { sm: "", lg: "" }, tone: { [kind]: "" } } })
    export function Badge(props) {
      const {size} = props
      return <span className={badge({size})}/>
    }
  `
  )
})

afterAll(() => {
  rmSync(cwd, { recursive: true, force: true })
})

const generic = "Change the shared component if it needs another style."
const guidance =
  "Use `size` (sm, icon-lg) or `variant` (primary, quiet) from `actions.tsx` instead."
const restyle = (
  name: string,
  text = generic,
  prop = "className",
  source = from
) => ({
  messageId: "restyle",
  data: { name, from: source, prop, guidance: text },
})

ruleTester("tsx").run(
  "component-contracts local variants",
  componentContracts,
  {
    valid: [
      { cwd, code: `${save}<Save size="custom" />`, options },
      {
        cwd,
        code: `${save}function Demo(Save) { return <Save className="p-4"/> }`,
        options,
      },
      {
        cwd,
        code: 'import { Plain } from "./actions.js"; <Plain className="p-1" />',
        options,
      },
      { cwd, code: restyled, options: [[{ ...action, allowRestyling: true }]] },
      {
        cwd,
        code: `${save}<Save className="mt-4" style={css}/>`,
        options: [
          [{ ...action, allowClassGroups: ["placement"], allowStyle: true }],
        ],
      },
    ],
    invalid: [
      { cwd, code: restyled, options, errors: [restyle("Action", guidance)] },
      {
        cwd,
        code: `${save}<Save size="sm" className="p-1" />`,
        options: [[{ ...action, variants: { size: ["xs"] } }]],
        errors: [
          {
            messageId: "variant",
            data: { name: "Action", from, prop: "size", allowed: "xs" },
          },
          restyle("Action", "Use `size` (xs) instead."),
        ],
      },
      {
        cwd,
        code: 'import UI from "./actions.js"; <UI.Action className="p-1" />',
        options,
        errors: [restyle("Action")],
      },
      {
        cwd,
        code: 'import { Mixed } from "./actions.js"; <Mixed className="p-1" />',
        options: [[{ name: "Mixed", from }]],
        errors: [
          restyle(
            "Mixed",
            "Use `size` (sm, icon-lg) or `tone` (danger, success) from `actions.tsx` instead."
          ),
        ],
      },
      {
        cwd,
        code: 'import { Chip } from "./chip"; <Chip className="p-1" />',
        options: [[{ name: "Chip", from: "./chip" }]],
        errors: [
          restyle(
            "Chip",
            "Use `size` (sm, md) from `chip.tsx` instead.",
            "className",
            "./chip"
          ),
        ],
      },
      {
        cwd,
        code: `${save}const Submit = Save; Submit(h, {}).style(css)`,
        options,
        errors: [restyle("Action", guidance, "style")],
      },
      {
        cwd,
        code: 'import * as UI from "./actions.js"; UI.View(h, {}).class("bg-red")',
        options,
        errors: [
          restyle(
            "View",
            "Use `intent` (danger, success) from `actions.tsx` instead.",
            "class"
          ),
        ],
      },
      {
        cwd,
        code: 'import Button from "./actions.js"; Button(h, {class:"m-0"})',
        options: [[{ from, name: "default" }]],
        errors: [
          restyle(
            "default",
            "Use `tone` (danger, success) from `actions.tsx` instead.",
            "class"
          ),
        ],
      },
      {
        cwd,
        code: 'import { Badge } from "./badge"; <Badge className="py-2" />',
        options: [[{ name: "Badge", from: "./badge" }]],
        errors: [
          restyle(
            "Badge",
            "Use `size` (sm, lg) from `badge.tsx` instead.",
            "className",
            "./badge"
          ),
        ],
      },
      {
        cwd,
        code: restyled,
        options: [[{ ...action, discoverVariants: false }]],
        errors: [restyle("Action")],
      },
      {
        cwd,
        code: restyled,
        options: [
          [{ ...action, discoverVariants: true, variants: { size: ["xs"] } }],
        ],
        errors: [restyle("Action", "Use `size` (xs) instead.")],
      },
      {
        cwd,
        code: restyled,
        options: [
          [{ ...action, allowRestyling: true, forbidUtilities: ["px-*"] }],
        ],
        errors: [
          {
            messageId: "utility",
            data: {
              name: "Action",
              prop: "className",
              token: "px-4",
              guidance,
            },
          },
        ],
      },
      ...[
        "Plain",
        "Overridden",
        "Unrelated",
        "Data",
        "Fixed",
        "Shadow",
        "Local",
        "Unused",
        "Dynamic",
        "Masked",
        "Missing",
      ].map((name) => ({
        cwd,
        code: `import { ${name} } from "./actions.js"; <${name} className="p-1" />`,
        options: [[{ name, from }]],
        errors: [restyle(name)],
      })),
      ...[
        "./barrel",
        "./fake",
        "./duplicate",
        "./type",
        "./invalid",
        "./missing",
        "./actions.js?raw",
      ].map((source) => ({
        cwd,
        code: `import { Action } from "${source}"; <Action className="p-1" />`,
        options: [[{ name: "Action", from: source }]],
        errors: [restyle("Action", generic, "className", source)],
      })),
    ],
  }
)
