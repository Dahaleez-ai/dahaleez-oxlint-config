import { describe, expect, it } from "vitest"

import { findingsOf, lintProject } from "../oxlint.ts"

const config = (
  base: "react" | "effect",
  options = ""
): string => `import { design } from "dahaleez-oxlint-config/design"
import { ${base} } from "dahaleez-oxlint-config/${base}"
import { defineConfig } from "oxlint"

export default defineConfig({
  extends: [${base}(), design(${options})],
  env: ${base}().env,
})
`

describe("design()", () => {
  it("shares class checks with react() without duplicate diagnostics", async () => {
    const diagnostics = await lintProject({
      config: config("react"),
      dependencies: { react: "^19.0.0", tailwindcss: "^4.0.0" },
      files: {
        "src/card.tsx":
          'export const Card = () => <div className="ml-2 bg-red-500 w-screen" />',
        "src/ui.ts": `import type { Html } from "effect/ui/html"

declare const h: Html.Tags<never>

export const label = h.span.class("pr-2")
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
      "src/ui.ts @dahaleez/tailwind(use-logical-classes)",
    ])
  })

  it("checks Effect UI builders and exported style maps without a Tailwind dependency", async () => {
    const diagnostics = await lintProject({
      config: config("effect"),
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
  })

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
