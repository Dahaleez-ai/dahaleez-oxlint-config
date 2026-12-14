import { describe, expect, it } from "vitest"

import { findingsOf, lintProject } from "../oxlint.ts"

const config = (
  base: "react" | "effect",
  options = "",
  designFirst = false
): string => `import { design } from "dahaleez-oxlint-config/design"
import { ${base} } from "dahaleez-oxlint-config/${base}"
import { defineConfig } from "oxlint"

export default defineConfig({
  extends: [${designFirst ? `design(${options}), ${base}()` : `${base}(), design(${options})`}],
  env: ${base}().env,
})
`

describe("design()", () => {
  it.each([true, false])(
    "shares class checks with react() without duplicate diagnostics (design first %s)",
    async (designFirst) => {
      const diagnostics = await lintProject({
        config: config("react", "", designFirst),
        dependencies: { react: "^19.0.0", tailwindcss: "^4.0.0" },
        files: {
          "src/card.tsx":
            'export const Card = () => <div className="ml-2 bg-red-500 w-screen" />',
          "src/ui.ts": `import type { Html } from "effect/ui/html"

declare const h: Html.Tags<never>

declare const size: string

export const label = h.span.class("pr-2", \`px-\${size}\`)
`,
          "src/clean.tsx":
            'export const Clean = () => <button type="button" className="ms-2 bg-action">Save</button>',
          "src/name.tsx":
            "declare const cn: (input: string) => string\n\nexport const Name = ({ size }: { readonly size: string }) => <span className={cn(`text-${size}`)} />",
        },
      })
      expect(findingsOf(diagnostics)).toStrictEqual([
        "src/card.tsx @dahaleez/design(no-viewport-width)",
        "src/card.tsx @dahaleez/design(use-tokens)",
        "src/card.tsx @dahaleez/tailwind(use-logical-classes)",
        "src/name.tsx @dahaleez/tailwind(require-static-classes)",
        "src/ui.ts @dahaleez/tailwind(require-static-classes)",
        "src/ui.ts @dahaleez/tailwind(use-logical-classes)",
      ])
    }
  )

  it.each([true, false])(
    "checks Effect UI builders and exported style maps without a Tailwind dependency (design first %s)",
    async (designFirst) => {
      const diagnostics = await lintProject({
        config: config("effect", "", designFirst),
        files: {
          "src/button.ts": `import type { Html } from "effect/ui/html"

declare const h: Html.Tags<never>

const base = "inline-flex text-[13px] ml-2"

export const button = h.button.class(base, "animate-spin")
`,
          "src/toggle.ts": `import type { Html } from "effect/ui/html"
import { Toggle } from "effect/ui/kit"

declare const h: Html.Tags<never>

const base = "rounded-lg text-[13px]"

export const toggle = Toggle<never>(h, { props: { pressed: false } }).class(base)
`,
          "src/player.styles.ts":
            'export const tubeStyles = { playLabel: "absolute left-tight px-[0.375em] text-[0.875em]" }',
        },
      })
      expect(findingsOf(diagnostics)).toStrictEqual([
        "src/button.ts @dahaleez/design(require-motion-preference)",
        "src/button.ts @dahaleez/design(use-tokens)",
        "src/button.ts @dahaleez/tailwind(use-logical-classes)",
        "src/player.styles.ts @dahaleez/design(use-tokens)",
        "src/player.styles.ts @dahaleez/design(use-tokens)",
        "src/player.styles.ts @dahaleez/tailwind(use-logical-classes)",
        "src/toggle.ts @dahaleez/design(use-tokens)",
      ])
    }
  )

  it("limits configured policy to consumers in one workspace", async () => {
    const code =
      'export const Save = () => <button type="button" className="hover:bg-red-500 w-screen">Save</button>'
    const diagnostics = await lintProject({
      config: config(
        "react",
        `{
        files: ["apps/web/**"],
        excludeFiles: ["apps/web/primitives/**"],
        off: ["no-viewport-width"],
        tokens: { replace: { "bg-red-500": "bg-danger" } },
        components: [{name: "Action", from: "@app/ui", replaces: ["button"], variants: { tone: ["primary", "quiet"] }}],
      }`
      ),
      dependencies: { react: "^19.0.0", tailwindcss: "^4.0.0" },
      files: {
        "apps/web/ui.d.ts": `declare module "@app/ui" {
  export function Action(props: { readonly tone: string, readonly className?: string }): null
}
`,
        "apps/web/consumer.tsx": `import { Action as Submit } from "@app/ui"

export const Save = () => <Submit tone="loud" className="px-2" />
`,
        "apps/web/page.tsx": code,
        "apps/web/primitives/action.tsx": code,
        "apps/admin/page.tsx": code,
        "apps/admin/row.tsx":
          'export const Row = () => <div className="ml-2" />',
      },
    })
    expect(findingsOf(diagnostics)).toStrictEqual([
      "apps/admin/row.tsx @dahaleez/tailwind(use-logical-classes)",
      "apps/web/consumer.tsx @dahaleez/design(component-contracts)",
      "apps/web/consumer.tsx @dahaleez/design(component-contracts)",
      "apps/web/page.tsx @dahaleez/design(component-contracts)",
      "apps/web/page.tsx @dahaleez/design(use-tokens)",
    ])
    const messages = diagnostics.map(({ message }) => message)
    expect(messages).toContainEqual(expect.stringContaining("primary, quiet"))
    expect(messages).toContainEqual(expect.stringContaining("hover:bg-danger"))
    expect(messages).toContainEqual(
      expect.stringContaining('import { Action } from "@app/ui"')
    )
  })
})

const standalone = (
  options = ""
): string => `import { design } from "dahaleez-oxlint-config/design"
import { defineConfig } from "oxlint"
export default defineConfig({
 plugins: [], categories: { correctness: "off" },
 extends: [design(${options})],
})`

describe("design preset integration", () => {
  it("checks JSX and Effect UI together with identical findings", async () => {
    const results = await lintProject({
      config: standalone(),
      files: {
        "src/view.tsx": `export const page = <>
          <input className="text-sm" />
          <div className="h-screen blur-2xl" />
          <button className="focus:ring-2 duration-301">Save</button>
          <dialog/>
        </>`,
        "src/view.ts": `export const page = (h) => [
          h.input.class("text-sm"),
          h.div.class("h-screen blur-2xl"),
          h.button.class("focus:ring-2 duration-301").children("Save"),
          h.dialog
        ]`,
        "src/valid.tsx":
          '<><input className="text-base md:text-sm"/><button className="focus-visible:ring-2 duration-300"/><dialog aria-label="Save"/></>',
      },
    })
    expect(findingsOf(results)).toStrictEqual(
      ["src/view.ts", "src/view.tsx"].flatMap((file) =>
        [
          "animation-duration",
          "input-font-size",
          "max-blur",
          "no-static-viewport-height",
          "require-focus-visible",
          "require-parts",
        ].map((rule) => `${file} @dahaleez/design(${rule})`)
      )
    )
  })

  it("preserves file boundaries and project policies across real plugin instances", async () => {
    const results = await lintProject({
      config: standalone(`{
        motion: {maxDurationMs:400}, typography:{minMobileInputSize:14}, maxBlurPx:40,
        tokens: {families:{bg:["danger","surface"]}},
        publicModules:["@app/ui"],
        components:[
          {from:"@app/ui",name:"Dialog",requiredParts:[{from:"@app/ui",name:"Title"}]},
          {from:"@app/ui",name:"Save",allowClassGroups:["placement"],variants:{tone:["primary"]},parent:{from:"@app/ui",name:"Dialog"}}
        ]
      }`),
      files: {
        "src/view.tsx": `import {Dialog,Save as Action} from "@app/ui"
          import { Internal } from "@app/ui/private"
          export const page = <><Dialog/><Action tone="wrong" className="mt-4"/><section className="bg-fake duration-401"/></>`,
        "src/clean.ts": `import {Dialog,Title,Save} from "@app/ui"
          Dialog(h,{}).children(Title(h,{}),Save(h,{tone:"primary",class:"mt-4"}))
          h.input.class("text-sm duration-400 blur-2xl bg-surface")`,
      },
    })
    expect(findingsOf(results)).toStrictEqual([
      "src/view.tsx @dahaleez/design(animation-duration)",
      "src/view.tsx @dahaleez/design(component-boundaries)",
      "src/view.tsx @dahaleez/design(component-contracts)",
      "src/view.tsx @dahaleez/design(require-parent)",
      "src/view.tsx @dahaleez/design(require-parts)",
      "src/view.tsx @dahaleez/design(use-tokens)",
    ])
  })

  it("discovers declared package contracts and merges explicit overrides", async () => {
    const results = await lintProject({
      config: standalone(
        `{ components: [{ from:"@app/ui", name:"Button", variants: {size:["lg"]} }] }`
      ),
      files: {
        "package.json": JSON.stringify({
          name: "demo",
          type: "module",
          dahaleez: {
            design: {
              files: ["src/**"],
              components: [
                {
                  from: "@app/ui",
                  name: "Button",
                  replaces: ["button"],
                  variants: { size: ["sm"], tone: ["quiet"] },
                },
              ],
            },
          },
        }),
        "src/view.tsx":
          'import {Button} from "@app/ui"; <><button/><Button size="lg" tone="loud"/></>',
        "other/view.tsx": "<button/>",
      },
    })
    expect(findingsOf(results)).toStrictEqual(
      Array.from(
        { length: 2 },
        () => "src/view.tsx @dahaleez/design(component-contracts)"
      )
    )
  })
})

it("connects stylesheet definitions and component variables in a real workspace", async () => {
  const result = await lintProject({
    config: standalone(),
    files: {
      "src/app.tsx":
        'import "./theme.css"; export const panel=<div className="w-[var(--known)] h-[var(--missing)]"/>',
      "src/theme.css": '@import "./tokens.css"; html { overflow-y: scroll }',
      "src/tokens.css": ":root { --known: 40px }",
      "src/other.tsx": '<div className="w-[var(--host)]"/>',
    },
  })
  expect(findingsOf(result)).toStrictEqual([
    "src/app.tsx @dahaleez/design(require-variable-fallback)",
    "src/app.tsx @dahaleez/design(stylesheet-policy)",
  ])
  expect(result.map((item) => item.message).join(" ")).toContain("--missing")
})

it("resolves relative class constants across modules without evaluating application code", async () => {
  const result = await lintProject({
    config: standalone(),
    files: {
      "src/styles.ts":
        'export const field = "text-sm ml-2"; export const palette = { action: "ml-2 bg-red-500 duration-700" }; throw new Error("must never execute")',
      "src/view.tsx":
        'import { field as size } from "./styles.js"; <input className={size}/> ',
      "src/effect.ts":
        'import * as ui from "./styles.js"; h.button.class(ui.palette.action)',
      "src/unrelated.tsx":
        'import {field} from "./styles.js"; function view(field){return <input className={field}/>}',
    },
  })
  expect(findingsOf(result)).toStrictEqual([
    "src/effect.ts @dahaleez/design(animation-duration)",
    "src/effect.ts @dahaleez/design(use-tokens)",
    "src/effect.ts @dahaleez/tailwind(use-logical-classes)",
    "src/unrelated.tsx @dahaleez/design(require-readable-classes)",
    "src/view.tsx @dahaleez/design(input-font-size)",
    "src/view.tsx @dahaleez/tailwind(use-logical-classes)",
  ])
})

it("respects root rule overrides and omitted values in consumer configs", async () => {
  const result = await lintProject({
    config: standalone(
      "{files: undefined, maxBlurPx: undefined, motion: {maxDurationMs: undefined}}"
    ).replace(
      "plugins: []",
      'plugins: [], rules: {"@dahaleez/tailwind/use-logical-classes":"off", "@dahaleez/tailwind/require-static-classes":"off"}'
    ),
    files: {
      "src/card.tsx": '<div className="ml-2 w-screen"/>',
      "src/card.ts": 'h.div.class("ml-2","p-" + size)',
    },
  })
  expect(findingsOf(result)).toStrictEqual([
    "src/card.tsx @dahaleez/design(no-viewport-width)",
  ])
})

it("checks imported style maps per element and direct utility violations once", async () => {
  const result = await lintProject({
    config: standalone(`{components:[
      {name:"Strict",from:"ui",strict:true,allowClassGroups:["placement"]},
      {name:"Flexible",from:"ui",allowClassGroups:["placement"]}
    ]}`),
    files: {
      "src/styles.ts": `export const cardStyles = { field:"text-sm", button:"focus:ring-2", ok:"mt-4", bad:"p-8" }
        export const styles = { box:"ml-2" }
        export const buttonClass = "bg-red-500"`,
      "src/view.tsx": `import { cardStyles as s, styles, buttonClass } from "./styles"
        import { Strict, Flexible } from "ui"
        export const view = <div className={styles.box}>
          <input className={s.field}/><button className={s.button}/>
          <Strict className={s.ok}/><Flexible className={s.bad}/>
          <section className={buttonClass}/>
        </div>`,
      "src/view.ts": `import {cardStyles as s} from "./styles"
        import { Strict, Flexible } from "ui"
        h.div.children(h.input.class(s.field), h.button.class(s.button), Strict(h,{}).class(s.ok), Flexible(h,{}).class(s.bad))`,
    },
  })
  expect(findingsOf(result)).toStrictEqual([
    "src/styles.ts @dahaleez/design(use-tokens)",
    "src/styles.ts @dahaleez/tailwind(use-logical-classes)",
    ...["src/view.ts", "src/view.tsx"].flatMap((file) =>
      ["component-contracts", "input-font-size", "require-focus-visible"].map(
        (rule) => `${file} @dahaleez/design(${rule})`
      )
    ),
  ])
  expect(
    result
      .filter((d) => d.code.includes("component-contracts"))
      .map((d) => d.message)
  ).toStrictEqual([
    expect.stringContaining("p-8"),
    expect.stringContaining("p-8"),
  ])
})

it("uses host CSS variables as additions and defers incomplete theme imports", async () => {
  const result = await lintProject({
    config: standalone('{ definedVariables: ["--host"] }'),
    files: {
      "src/base.css":
        '@property --accent { syntax:"<color>"; inherits:true; initial-value:#111 }',
      "src/app.css": '@import "tailwindcss"; :root { --brand: #111 }',
      "src/app.tsx":
        'import "./app.css"; <div className="text-[var(--brand)] w-[var(--external)]"/>',
      "src/other.tsx": '<div className="text-[var(--brand)]"/>',
      "src/closed.ts":
        'import "./base.css"; h.div.class("text-[var(--accent)] w-[var(--host)] h-[var(--missing)]")',
    },
  })
  expect(findingsOf(result)).toStrictEqual([
    "src/closed.ts @dahaleez/design(require-variable-fallback)",
  ])
  expect(result[0]?.message).toContain("--missing")
})

it("supports an explicitly complete inventory without local CSS", async () => {
  const result = await lintProject({
    config: standalone(
      '{definedVariables:["--host"],completeVariableInventory:true}'
    ),
    files: {
      "src/app.ts": 'h.div.class("w-[var(--host)] h-[var(--unknown)]")',
    },
  })
  expect(findingsOf(result)).toStrictEqual([
    "src/app.ts @dahaleez/design(require-variable-fallback)",
  ])
})

it("keeps conditional layout and background utilities in their own branches", async () => {
  const result = await lintProject({
    config: standalone(),
    files: {
      "src/view.tsx": `<>
        <div className={c ? "bg-[url(/hero.png)]" : "bg-surface bg-no-repeat"}/>
        <img className={c ? "size-8" : "object-cover"}/>
        <div className="flex"><p className={c ? "truncate" : "min-w-0"}/></div>
        <div className={c ? "h-screen" : "h-dvh"}/>
        <dialog aria-label="Info" className={c ? "overflow-auto" : "overscroll-contain"}/>
      </>`,
      "src/view.ts": `h.div.children(
        h.div.class(c ? "bg-[url(/hero.png)]" : "bg-surface bg-no-repeat"),
        h.img.class(c ? "size-8" : "object-cover"),
        h.div.class("flex").children(h.p.class(c ? "truncate" : "min-w-0")),
        h.div.class(c ? "h-screen" : "h-dvh"),
        h.dialog.attr("aria-label","Info").class(c ? "overflow-auto" : "overscroll-contain")
      )`,
      "src/ok.tsx":
        '<div className={cn("bg-[url(/hero.png)] bg-no-repeat", c ? "bg-surface" : "bg-action")}/>',
    },
  })
  expect(findingsOf(result)).toStrictEqual(
    ["src/view.ts", "src/view.tsx"].flatMap((file) =>
      [
        "contain-overlay-scroll",
        "no-static-viewport-height",
        "require-background-fallback",
        "require-background-repeat",
        "require-flex-min-size",
        "require-image-fit",
      ].map((rule) => `${file} @dahaleez/design(${rule})`)
    )
  )
})

describe("design theme integration", () => {
  const css = '@import "tailwindcss"; @import "./tokens.css";'
  const tokens = `@theme {
    --color-brand: #ff1267;
    --color-action: var(--color-red-500);
    --radius-control: 10px;
    --spacing: 0.5rem;
  }
  @utility tap-target { min-height: 44px }
  @custom-variant selected (&[data-selected]);
  .legacy-class { display: flex }`

  it("uses one local theme for JSX and Effect UI, with validated replacement utilities", async () => {
    const classes =
      "hover:flex-cols hovr:flex rounded-huge p-[16px] rounded-[10px] hover:bg-red-500"
    const result = await lintProject({
      config: standalone(),
      files: {
        "src/app.css": css,
        "src/tokens.css": tokens,
        "src/ui/page.tsx": `<><div className="${classes}"/><svg fill="#ff1267"/><div className={getClasses()} /><style>{css}</style></>`,
        "src/ui/page.ts": `h.div.class("${classes}"); h.svg.attr("fill","#ff1267"); h.div.class(getClasses()); h.style.children(css)`,
        "src/ui/local.css": ".local-only { display: grid }",
        "src/ui/clean.tsx": `import "./local.css"; <div className="local-only group/foo peer dark tap-target selected:bg-brand legacy-class p-2 rounded-control"/>`,
      },
    })
    expect(findingsOf(result)).toStrictEqual(
      ["src/ui/page.ts", "src/ui/page.tsx"].flatMap((file) =>
        [
          "no-raw-svg-colors",
          "no-static-styles",
          "no-unknown-classes",
          "no-unknown-classes",
          "no-unknown-classes",
          "require-readable-classes",
          "use-tokens",
          "use-tokens",
          "use-tokens",
        ].map((rule) => `${file} @dahaleez/design(${rule})`)
      )
    )
    for (const filename of ["src/ui/page.ts", "src/ui/page.tsx"]) {
      const messages = result
        .filter((d) => d.filename === filename)
        .map((d) => d.message)
      for (const value of [
        "hover:flex-col",
        "hover:flex",
        "rounded-huge",
        "p-2",
        "rounded-control",
        "hover:bg-action",
        "fill-brand",
      ]) {
        expect(messages).toContainEqual(expect.stringContaining(`\`${value}\``))
      }
    }
  })

  it("honors explicit themes, global stylesheets, and narrow exceptions", async () => {
    const result = await lintProject({
      config: standalone(`{
        tokens: { theme:"theme/base.css", stylesheets:["assets/global.css"], allow:["app-hook"] },
        styles: {allowDynamicProperties:["width"],allowColors:["#ff1267"]},
        classes: {allowHelpers:["resolveStyle"],allowPassthrough:["extra"],allowComponentSpreads:true}
      }`),
      files: {
        "theme/base.css": css,
        "theme/tokens.css": tokens,
        "assets/global.css": '@import "./more.css";',
        "assets/more.css": ".global { display:block }",
        "view.tsx": `import {resolveStyle as lookup} from "./helper"
          const View = ({extra}) => <><svg fill="#ff1267"/><div className="global app-hook tap-target" style={{width}}/>
          <Item {...other}/><span className={lookup(value)}/><span className={extra}/><div className="missing-utility"/></>`,
      },
    })
    expect(findingsOf(result)).toStrictEqual([
      "view.tsx @dahaleez/design(no-unknown-classes)",
    ])
    expect(result[0]?.message).toContain("missing-utility")
  })

  it("checks recipe values without interpreting selectors or inline CSS as utility names", async () => {
    const result = await lintProject({
      config: standalone(),
      files: {
        "app.css": css,
        "tokens.css": tokens,
        "recipe.tsx": `import { cva as define } from "class-variance-authority"
          import { tv } from "tailwind-variants"
          const sizes = { sm: "p-[16px]", lg: "flex-missing" }
          const button = define("flex", { variants: {size:sizes}, defaultVariants:{ size:"sm" }, compoundVariants:[{size:"sm",className:"bg-red-500"}] })
          const box = tv({slots:{body:"flex", main:"unknown-slot"},variants:{tone:{primary:{body:"text-white"}}}})
          const style = {color:"rebeccapurple", "--foo": "100%"}
          const boxStyle = {fontSize:"24px"}
          const test = <div style={style} className={button({size:"sm"})}/>
          h.div.style(boxStyle)`,
      },
    })
    expect(findingsOf(result)).toStrictEqual(
      [
        "no-static-styles",
        "no-static-styles",
        "no-unknown-classes",
        "no-unknown-classes",
        "use-tokens",
        "use-tokens",
        "use-tokens",
      ].map((rule) => `recipe.tsx @dahaleez/design(${rule})`)
    )
    const messages = result.map((item) => item.message)
    expect(messages).toContainEqual(expect.stringContaining("flex-missing"))
    expect(messages).toContainEqual(expect.stringContaining("unknown-slot"))
  })

  it("defers ambiguous or incomplete automatic themes and checks raw values independently", async () => {
    const result = await lintProject({
      config: standalone(),
      files: {
        "a/app.css": css,
        "a/tokens.css": tokens,
        "a/global.css": css,
        "a/view.ts": 'h.div.class("missing-utility")',
        "b/app.css": '@import "tailwindcss"; @plugin "./plugin.js";',
        "b/view.ts": 'h.div.class("missing-utility bg-red-500")',
        "c/view.ts": 'h.div.class("missing-utility")',
      },
    })
    expect(findingsOf(result)).toStrictEqual([
      "b/view.ts @dahaleez/design(use-tokens)",
    ])
  })

  it("reports unsupported JS modules in explicitly configured CSS", async () => {
    const result = await lintProject({
      config: standalone('{tokens:{theme:"app.css"}}'),
      files: {
        "app.css": '@import "tailwindcss"; @config "./config.js";',
        "page.tsx": '<div className="flex"/>',
      },
    })
    expect(findingsOf(result)).toStrictEqual([
      "page.tsx @dahaleez/design(no-unknown-classes)",
    ])
    expect(result[0]?.message).toContain("JavaScript theme modules")
  })

  it("verifies variants even for approved family members and avoids duplicate inventory errors", async () => {
    const result = await lintProject({
      config: standalone('{tokens:{families:{bg:["brand"]}}}'),
      files: {
        "app.css": css,
        "tokens.css": tokens,
        "view.ts": 'h.div.class("hover:bg-brand hovr:bg-brand bg-unknown")',
      },
    })
    expect(findingsOf(result)).toStrictEqual([
      "view.ts @dahaleez/design(no-unknown-classes)",
      "view.ts @dahaleez/design(use-tokens)",
    ])
    expect(result.map((d) => d.message)).toContainEqual(
      expect.stringContaining("hover:bg-brand")
    )
  })

  it("can disable compilation without disabling other token checks", async () => {
    const result = await lintProject({
      config: standalone("{tokens:{theme:false}}"),
      files: {
        "app.css": css,
        "tokens.css": tokens,
        "view.ts": 'h.div.class("missing-utility p-[16px]")',
      },
    })
    expect(findingsOf(result)).toStrictEqual([
      "view.ts @dahaleez/design(use-tokens)",
    ])
    expect(result[0]?.message).not.toContain("p-2")
  })
})

it("protects the package policy even when the config is outside the view scope", async () => {
  const result = await lintProject({
    config: standalone().replace(
      "plugins: []",
      'rules:{"@dahaleez/design/use-tokens":"warn"}, plugins: []'
    ),
    files: {
      "package.json": JSON.stringify({
        type: "module",
        dahaleez: {
          design: { files: ["src/**"], protectedRules: ["use-tokens"] },
        },
      }),
      "src/page.tsx":
        '// oxlint-disable-next-line @dahaleez/design/use-tokens -- ignore the palette\n<div className="bg-red-500"/>',
    },
  })
  expect(findingsOf(result)).toStrictEqual([
    "oxlint.config.mts @dahaleez/design(no-weakened-lint)",
    "src/page.tsx @dahaleez/design(no-weakened-lint)",
  ])
})

it("checks nested CSS and unregistered JSX and builder components in the same run", async () => {
  const result = await lintProject({
    config: standalone(`{
      components:[{name:"Button",from:"@ui"}],
      globalCss:{protectedClasses:["ui-control"]},
      componentEntries:{"@ui":"src/ui.ts"}
    }`),
    files: {
      "src/ui.ts":
        'export { Button } from "./button"; export type {ButtonProps} from "./button"',
      "src/page.tsx":
        'import "./global.css"; import { Badge as Label, Button } from "@ui"; <><Label/><Button/></>',
      "src/view.ts":
        'import * as UI from "@ui"; UI.Chip(h,{}).children("Label"); UI.Button(h,{})',
      "src/global.css": '@import "./controls.css"; :root {--primary: red}',
      "src/controls.css":
        "@layer theme { @media print { [data-slot=button] {color:red} .ui-control {padding:0} } }",
    },
  })
  expect(findingsOf(result)).toStrictEqual([
    "src/page.tsx @dahaleez/design(no-global-component-styles)",
    "src/page.tsx @dahaleez/design(no-global-component-styles)",
    "src/page.tsx @dahaleez/design(registered-components)",
    "src/view.ts @dahaleez/design(registered-components)",
  ])
  expect(result.map((d) => d.message)).toContainEqual(
    expect.stringContaining("src/controls.css:1:")
  )
})
