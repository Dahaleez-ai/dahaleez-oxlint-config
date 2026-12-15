import { expect, it } from "vitest"

import { design } from "../../src/entries/design.ts"
import { designManifest } from "../../src/modules/design/manifest.ts"
import { findingsOf, lintProject } from "../oxlint.ts"

const config = (
  options = ""
): string => `import {design} from "dahaleez-oxlint-config/design"
export default {plugins:[],categories:{correctness:"off"},extends:[design(${options})]}`

it("makes every design check an error in the base and scoped configurations", () => {
  const base = design()
  const scoped = design({
    files: ["**/*.tsx"],
    tokens: { theme: "src/app.css" },
    components: [{ from: "@ui", name: "Icon", iconOnly: true }],
  })
  for (const name of Object.keys(designManifest.rules)) {
    const id = `@dahaleez/design/${name}`
    expect(base.rules?.[id]).toBe("error")
    const override = scoped.overrides?.[0]?.rules?.[id]
    expect(Array.isArray(override) ? override[0] : override).toBe("error")
  }
})

it("enforces the same native control requirements on JSX and Effect UI", async () => {
  const results = await lintProject({
    config: config(),
    files: {
      "view.tsx": `<>
    <button className="outline-none focus-visible:outline-2">Save</button>
    <input type="number" name="otp"/>
    <p aria-live="polite" className="hidden">Saved</p>
    <button aria-label="Delete">Edit</button>
    <a className="disabled:opacity-50" href="/">Home</a>
    <div className="transition-all">Loading</div>
    </>`,
      "builder.ts": `h.div.children(
      h.button.class("outline-none focus-visible:outline-2").children("Save"),
      h.input.attrs({type:"number",name:"otp"}),
      h.p.attrs({"aria-live":"polite"}).class("hidden").children("Saved"),
      h.button.attrs({"aria-label":"Delete"}).children("Edit"),
      h.a.attrs({href:"/"}).class("disabled:opacity-50").children("Home"),
      h.div.class("transition-all").children("Loading")
    )`,
      "clean.tsx": `<><button className="focus-visible:ring-2" aria-label={t("delete")}>{t("delete")}</button>
    <input type="text" inputMode="numeric" autoComplete="one-time-code"/>
    <div role="status" className="sr-only">{saved && "Saved"}</div>
    <div inert><button disabled><svg/></button></div></>`,
    },
  })
  const ids = [
    "require-visible-focus",
    "no-number-input-for-codes",
    "no-hidden-live-region",
    "label-in-name",
    "no-dead-variants",
    "no-transition-all",
  ]
  expect(findingsOf(results)).toStrictEqual(
    ["builder.ts", "view.tsx"]
      .flatMap((file) => ids.map((id) => `${file} @dahaleez/design(${id})`))
      .toSorted()
  )
  expect(results.every(({ severity }) => severity === "error")).toBe(true)
})

it("passes component policy into the definition and usage checks", async () => {
  const results = await lintProject({
    config: config(
      `{components:[{from:"@ui",name:"Action",iconOnly:true,allowRestyling:true,variants:{tone:["soft","solid"]}}],componentEntries:{"@ui":"src/ui.tsx"}}`
    ),
    files: {
      "src/ui.tsx":
        "export function Action({className,tone}:{className?:string,tone:string}){return <button data-tone={tone}/>}",
      "src/view.tsx": 'import {Action} from "@ui"; <Action/>',
    },
  })
  expect(findingsOf(results)).toStrictEqual([
    "src/ui.tsx @dahaleez/design(classname-passthrough)",
    "src/ui.tsx @dahaleez/design(closed-variants)",
    "src/view.tsx @dahaleez/design(icon-button-label)",
  ])
})
