import { ruleTester } from "../../../../test/rule-tester.ts"
import { componentContracts } from "./component-contracts.ts"

const action = {
  name: "Action",
  from: "@app/ui",
  replaces: [
    "button",
    { name: "Button", from: "old-ui" },
    { name: "Toggle", from: "effect/ui/kit" },
  ],
  variants: { tone: ["quiet", "primary"] },
}
const options = [[action]]
const alias = 'import { Action as Save } from "@app/ui"; '
const prefer = {
  messageId: "prefer",
  data: { name: "Action", from: "@app/ui" },
}
const variant = {
  messageId: "variant",
  data: {
    name: "Action",
    from: "@app/ui",
    prop: "tone",
    allowed: "quiet, primary",
  },
}
const restyle = { messageId: "restyle" }

ruleTester("tsx").run("component-contracts", componentContracts, {
  valid: [
    {
      code: `${alias}Save(h, state, {tone:"quiet"})`,
      options: [[{ ...action, strict: true }]],
      settings: { effectOptionsIndex: { "@app/ui": { Action: 2 } } },
    },
    "<button />",
    {
      code: 'import type { Button } from "old-ui"; type Label = typeof Button',
      options,
    },
    { code: `${alias}<Save tone="quiet" />`, options },
    {
      code: `${alias}function Demo(Save) { return <Save tone="ghost" className="p-2" /> }`,
      options,
    },
    {
      code: 'import { Action } from "other"; <Action tone="ghost" />',
      options,
    },
    { code: 'const h = service; h.button.class("px-2")', options },
    { code: `${alias}<Save tone={dynamic} {...props} />`, options },
    {
      code: `${alias}Save(h,{ tone:"primary" }).class("p-2")`,
      options: [[{ ...action, allowRestyling: true }]],
    },
    {
      code: 'import * as Ui from "@app/ui"; Ui.Action(h, {tone:"quiet"})',
      options,
    },
  ],
  invalid: [
    {
      code: `${alias}Save(h, state, {tone:"ghost"})`,
      options: [[{ ...action, strict: true }]],
      settings: { effectOptionsIndex: { "@app/ui": { Action: 2 } } },
      errors: [variant],
    },
    {
      code: `${alias}Save(h, state, options)`,
      options: [[{ ...action, strict: true }]],
      settings: { effectOptionsIndex: { "@app/ui": { Action: 2 } } },
      errors: [{ messageId: "spread" }],
    },
    {
      code: `${alias}Save(h, state).class("p-4")`,
      options: [[{ ...action, strict: true }]],
      settings: { effectOptionsIndex: { "@app/ui": { Action: 2 } } },
      errors: [restyle],
    },
    { code: 'import {Button} from "old-ui"', options, errors: [prefer] },
    {
      code: 'import * as Old from "old-ui"; <Old.Button>Save</Old.Button>',
      options,
      errors: [prefer],
    },
    {
      code: `${alias}Save(h, {}).attr("class", classes)`,
      options,
      errors: [restyle],
    },
    { code: "<button />", options, errors: [prefer] },
    {
      code: 'const view = (h) => h.button.class("p-2").children("Go")',
      options,
      errors: [prefer],
    },
    {
      code: 'import { Button as Old } from "old-ui"; <Old />',
      options,
      errors: [prefer],
    },
    {
      code: 'import { Toggle as KitToggle } from "effect/ui/kit"; KitToggle<Msg>(h, {}).class("px-2")',
      options,
      errors: [prefer],
    },
    {
      code: `${alias}const tone = "ghost" as const; <Save tone={tone} className={classes} style={style} />`,
      options,
      errors: [variant, restyle, restyle],
    },
    {
      code: 'import * as Ui from "@app/ui"; <Ui.Action tone="ghost" />',
      options,
      errors: [variant],
    },
    {
      code: `${alias}Save(h, {tone:"ghost",class:"p-3"}).attr("id","save").style(opts)`,
      options,
      errors: [variant, restyle, restyle],
    },
  ],
})

const stack = {
  name: "Stack",
  from: "#ui",
  replaces: ["div", { name: "default", from: "#internal/view" }],
  allowClassGroups: ["layout"],
}

const strict = {
  ...action,
  strict: true,
  variants: { ...action.variants, size: ["sm", "md"] },
  allowClassGroups: ["placement"],
  allowUtilities: ["grow", "gap-*", "md:flex"],
  forbidUtilities: ["mt-0", "gap-0"],
}

const policies = [[strict, stack]]
const utility = { messageId: "utility" }
const opaque = { messageId: "opaque" }
const spread = { messageId: "spread" }
const size = {
  messageId: "variant",
  data: { name: "Action", from: "@app/ui", prop: "size", allowed: "sm, md" },
}
const useStack = { messageId: "prefer", data: { name: "Stack", from: "#ui" } }

ruleTester("tsx").run("component-contracts policies", componentContracts, {
  valid: [
    {
      code: 'import { Stack as Layout } from "#ui"; <Layout className="grid grid-cols-2 gap-2 items-center min-w-0" />',
      options: policies,
    },
    {
      code: 'import * as UI from "#ui"; UI.Stack(h, {}).class("flex flex-wrap gap-4")',
      options: policies,
    },
    {
      code: `${alias}const choice = compact ? "sm" : "md"; const props = { size: choice }; <Save {...{...props, tone:"quiet"}} />`,
      options: policies,
    },
    {
      code: `${alias}const props = {tone:"invalid"}; <Save {...props} tone="quiet" />`,
      options: policies,
    },
    {
      code: `${alias}const props = compact ? {size:"sm"} : {size:"md"}; Save(h, {...props}).attrs({tone:"primary"})`,
      options: policies,
    },
    {
      code: `${alias}const key = "class"; Save(h, {}).attr(key, "md:!-mt-4 md:flex").class("grow", "gap-4")`,
      options: policies,
    },
    {
      code: `${alias}import cx from "clsx"; <Save className={cx("m-4", ready && "self-center", {"gap-4": enabled})} />`,
      options: policies,
    },
    {
      code: `${alias}const css = active ? "ms-2" : "ms-4"; <Save className={\`grow \${css}\`} />`,
      options: policies,
    },
    {
      code: `${alias}<Save className={unknown(value)} tone={dynamic} {...unresolved} />`,
      options: [[{ ...strict, strict: false }]],
    },
    {
      code: `${alias}<Save style={{width}} />`,
      options: [[{ ...action, allowStyle: true }]],
    },
    {
      code: `${alias}<Save size="sm" />`,
      options: [
        [
          {
            ...strict,
            customScrollbar: true,
            focusVisible: true,
            minHitAreaPx: 44,
            cursor: "pointer",
            disableLabelSelection: true,
            tabularNumerals: true,
            tracking: { latin: ["tracking-wide"], arabic: ["tracking-normal"] },
            triggerOrigin: true,
            iconSwap: true,
            textSwap: true,
            interruptible: true,
            maxDurationMs: 250,
            parent: { name: "Form", from: "#ui" },
          },
        ],
      ],
    },
    {
      code: 'import type Internal from "#internal/view"; type View = typeof Internal',
      options: policies,
    },
    {
      code: `${alias}const map = { props: {size:"sm"}, tones:{save:"quiet"}, layout:"m-2"}; <Save {...map.props} tone={map.tones.save} className={map.layout}/>`,
      options: policies,
    },
  ],
  invalid: [
    {
      code: "<button />",
      options: [
        [{ name: "default", from: "#ui/button", replaces: ["button"] }],
      ],
      errors: [{ messageId: "preferDefault" }],
    },
    {
      code: `${alias}const Submit = Save; const Send = Submit; <Send size="large" />`,
      options: policies,
      errors: [size],
    },
    {
      code: 'import * as UI from "@app/ui"; const Submit = UI.Action; Submit(h, {size:"lg"})',
      options: policies,
      errors: [size],
    },
    {
      code: `${alias}const map = {size:"lg",...other}; <Save size={map.size} />`,
      options: policies,
      errors: [opaque],
    },
    {
      code: `${alias}<Save className="md:!p-2" />`,
      options: [
        [{ ...action, allowRestyling: true, forbidUtilities: ["md:p-*"] }],
      ],
      errors: [utility],
    },
    { code: "<div />", options: policies, errors: [useStack] },
    {
      code: 'const view = h => h.div.children("Hello")',
      options: policies,
      errors: [useStack],
    },
    {
      code: 'import View from "#internal/view"; <View>Text</View>',
      options: policies,
      errors: [useStack],
    },
    {
      code: 'import View from "#internal/view"',
      options: policies,
      errors: [useStack],
    },
    {
      code: 'import {Stack} from "#ui"; <Stack className="flex p-2" />',
      options: policies,
      errors: [utility],
    },
    {
      code: `${alias}const tone = active ? "quiet" : "loud"; <Save tone={tone} size="lg" />`,
      options: policies,
      errors: [variant, size],
    },
    {
      code: `${alias}const props = {size: "lg"}; Save(h, {...props}).attr("tone", "loud")`,
      options: policies,
      errors: [size, variant],
    },
    {
      code: `${alias}<Save {...props} />`,
      options: policies,
      errors: [spread],
    },
    {
      code: `${alias}Save(h, {...opts}).attrs(extra)`,
      options: policies,
      errors: [spread, spread],
    },
    { code: `${alias}Save(h, options)`, options: policies, errors: [spread] },
    {
      code: `${alias}<Save {...{[key]: value}} />`,
      options: policies,
      errors: [spread],
    },
    {
      code: `${alias}const props = {...props}; <Save {...props} />`,
      options: policies,
      errors: [spread],
    },
    {
      code: `${alias}<Save className={makeClass(value)} size={dynamic} />`,
      options: policies,
      errors: [opaque, opaque],
    },
    {
      code: `${alias}Save(h, {}).class("m-" + size)`,
      options: policies,
      errors: [opaque],
    },
    {
      code: `${alias}<Save className={\`mt-\${size}\`} />`,
      options: policies,
      errors: [opaque],
    },
    {
      code: `${alias}<Save className="m-2 md:bg-brand !p-3" style={css} />`,
      options: policies,
      errors: [utility, utility, restyle],
    },
    {
      code: `${alias}Save(h, {}).attr("class", "md:mt-0!").class("gap-0").style(css)`,
      options: policies,
      errors: [utility, utility, restyle],
    },
    {
      code: `${alias}import cx from "clsx"; <Save wrapperClassName={cx("grow", {"p-3": active}, dynamic)} />`,
      options: policies,
      errors: [opaque, utility],
    },
    {
      code: `${alias}<Save className="bg-red-400 hover:!p-4" style={styles} />`,
      options: [
        [
          {
            ...action,
            allowRestyling: true,
            forbidUtilities: ["p-*"],
            allowStyle: false,
          },
        ],
      ],
      errors: [utility, restyle],
    },
  ],
})
