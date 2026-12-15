import { describe, expect, it } from "vitest"

import { findingsOf, lintProject } from "../../../../test/oxlint.ts"

const config = (theme: string): string => `
import {design} from "dahaleez-oxlint-config/design"
const preset=design({tokens:{theme:${theme}}})
const id="@dahaleez/design/text-contrast"
export default {plugins: [],categories:{correctness:"off"},jsPlugins:preset.jsPlugins,rules:{[id]:preset.rules[id]}}
`

const css = `@import "tailwindcss";
@theme inline {
  --color-canvas: var(--background);
  --color-emphasis: var(--fg);
  --color-quiet: #888;
  --color-clash: var(--clash);
  --color-good: #000;
  --color-surface: #fff;
  --color-faint: rgb(255 255 255 / 10%);
}
:root { --background: white; --fg: black; --clash:white }
.dark { --background: black; --fg: #111 }
[data-mode='other'] { --clash:black }
`

describe("text-contrast", () => {
  it("evaluates both renderers, dark aliases, WCAG thresholds and explicit overrides", async () => {
    const diagnostics = await lintProject({
      config: config('"theme.css"'),
      files: {
        "theme.css": css,
        "a.tsx": '<p className="bg-surface text-quiet text-sm">Read</p>',
        "b.ts": 'h.span.class("bg-canvas text-emphasis").children("اقرأ")',
        "c.tsx":
          '<span className="bg-surface text-good dark:text-surface">Hello</span>',
        "d.ts":
          'h.p.attrs({class:"bg-surface text-surface"}).children("Hello")',
        "valid.tsx": `<>
      <span className="text-quiet text-2xl bg-surface">Large</span>
      <span className="text-good bg-surface">Text</span>
      <p className="bg-canvas text-emphasis dark:text-surface">Good</p>
      <span className="bg-surface text-faint">Alpha</span>
      <p className="bg-surface text-clash">Ambiguous</p>
      <span className="bg-surface text-surface" style={override}>Unknown</span>
      <button disabled className="bg-surface text-surface">Disabled</button>
      <span className={ok?"bg-good text-surface":"bg-surface text-good"}>Conditional</span>
      <p className="text-surface bg-surface/30">Opacity</p>
      <p className="text-surface bg-surface" />
      <span hidden><p className="text-surface bg-surface">Hidden</p></span>
      <p className="text-surface bg-surface bg-linear-to-r">Gradient</p>
      </>`,
      },
    })
    expect(findingsOf(diagnostics)).toStrictEqual(
      ["a.tsx", "b.ts", "c.tsx", "d.ts"].map(
        (file) => `${file} @dahaleez/design(text-contrast)`
      )
    )
    expect(diagnostics.every((d) => d.severity === "error")).toBe(true)
    expect(diagnostics.find((d) => d.filename === "a.tsx")?.message).toContain(
      "4.5:1"
    )
    expect(diagnostics.find((d) => d.filename === "b.ts")?.message).toContain(
      "dark"
    )
  })

  it("honors theme discovery and the compiler opt-out", async () => {
    const files = {
      "src/app.css": css,
      "src/view.tsx": '<p className="text-surface bg-surface">Text</p>',
    }
    expect(
      findingsOf(await lintProject({ config: config("undefined"), files }))
    ).toStrictEqual(["src/view.tsx @dahaleez/design(text-contrast)"])
    expect(await lintProject({ config: config("false"), files })).toStrictEqual(
      []
    )
  })
})
