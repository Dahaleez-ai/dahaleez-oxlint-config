import { setupEffect } from "@xstate/effect"
import { describe, expect, it } from "vitest"
import { createActor } from "xstate"

import { effect } from "../../src/entries/effect.ts"
import { react } from "../../src/entries/react.ts"
import { typescript } from "../../src/entries/typescript.ts"
import { xstate } from "../../src/entries/xstate.ts"
import { xstateManifest } from "../../src/modules/xstate/manifest.ts"
import { findingsOf, lintProject } from "../oxlint.ts"

const standalone = `import { xstate } from "dahaleez-oxlint-config/xstate"
export default { plugins: [], categories: { correctness: "off" }, extends: [xstate()] }`

const fromBase = (
  entry: string,
  option = ""
): string => `import { ${entry} } from "dahaleez-oxlint-config/${entry}"
const preset = ${entry}({ ${option} })
export default {
  plugins: [], categories: {correctness: "off"},
  jsPlugins: preset.jsPlugins.filter(path => path.includes("/xstate/")),
  rules: Object.fromEntries(Object.entries(preset.rules).filter(([id])=>id.startsWith("@dahaleez/xstate/")))
}`

const invalid = `import {setupEffect as make} from "@xstate/effect"
export const machine = make({}).createMachine({
 initial: 'idle', states: { idle: { always: {target:'idle'} } }
})`

describe("XState v6 preset", () => {
  it("reports every machine rule as an error in all three host presets", () => {
    const expected = Object.fromEntries(
      Object.keys(xstateManifest.rules).map((name) => [
        `@dahaleez/xstate/${name}`,
        "error",
      ])
    )
    expect(xstate().rules).toStrictEqual(expected)
    for (const entry of [typescript, react, effect]) {
      expect(entry().rules).toMatchObject(expected)
      expect(entry({ xstate: false }).rules).not.toHaveProperty(
        "@dahaleez/xstate/no-v5-api"
      )
    }
  })

  it.each([
    ["typescript", "5.33.5", "", false],
    ["react", "6.0.0-beta.12", "", true],
    ["effect", "6.0.0-beta.12", "xstate: false", false],
    ["typescript", "7.0.0", "", false],
    ["effect", "", "", false],
    ["effect", "", "xstate: true", true],
    ["effect", "@xstate/effect", "", true],
  ] as const)(
    "selects rules for %s with %s and %s",
    async (entry, version, option, enabled) => {
      const dependencies: Record<string, string> = {}
      if (version === "@xstate/effect") {
        dependencies[version] = "1.0.0-beta.5"
      } else if (version) {
        dependencies["xstate"] = version
      }
      const results = await lintProject({
        dependencies,
        config: fromBase(entry, option),
        files: { "src/app.ts": invalid },
      })
      expect(findingsOf(results)).toStrictEqual(
        enabled ? ["src/app.ts @dahaleez/xstate(no-infinite-loop)"] : []
      )
    }
  )

  it("detects hidden errors in both factories and leaves v6 contracts and local helpers alone", async () => {
    const files: Record<string, string> = {}
    Object.assign(files, {
      "clean.ts": `import { createMachine } from "xstate"
      export const app=createMachine({context:{}, invariants:{safe:()=>true},initial:"on",states:{
      on:{on:{GO:()=>({target:"polled-too-fast",ensures:{safe:()=>true}})}}, "polled-too-fast":{}
      }})`,
      "local.ts":
        'const setupEffect = custom; setupEffect({}).createMachine({states:{one:{always:{target:"one"}}}})',
    })
    const checks = [
      ["no-infinite-loop", 'always:{target:"back"}'],
      ["no-invalid-transition-props", 'on:{GO:{target:"missing"}}'],
      ["no-impure-transition", "on:{GO:()=>({context:{at:readClock()}})}"],
      ["no-invalid-transition-props", 'on:{GO:{traget:"done"}}'],
      ["no-impure-transition", "on:{GO:()=>({context:{at:Date.now()}})}"],
      ["no-impure-transition", "on:{GO:({context})=>{context.at=1}}"],
      ["no-infinite-loop", 'always:{target:"idle"}'],
      ["no-async-machine-function", 'on:{GO:async()=>({target:"done"})}'],
      ["no-ondone-outside-compound-state", 'onDone:{target:"done"}'],
      [
        "enq-usage",
        'on:{GO:({context},enq)=>{enq(()=>{});if(!context.at)return;return {target:"done"}}}',
      ],
    ] as const
    const expected: Array<string> = []
    for (const [path, factory] of [
      ["xstate", "setup"],
      ["@xstate/effect", "setupEffect"],
    ] as const) {
      for (const [index, [rule, body]] of checks.entries()) {
        const file = `${factory}-${index}.ts`
        files[file] = `import * as State from "${path}"
        const readClock=()=>Date.now()
        const builder = State.${factory}({})
        export const app=builder.createMachine({context:{at:0}, initial:"idle",states:{idle:{${body}},done:{},back:{always:{target:"idle"}}}})`
        expected.push(`${file} @dahaleez/xstate(${rule})`)
      }
    }
    const results = await lintProject({ config: standalone, files })
    expect(findingsOf(results)).toStrictEqual(expected.toSorted())
    expect(results.every(({ severity }) => severity === "error")).toBe(true)
  })

  it("executes a valid Effect machine with a state named on against the pinned runtime", () => {
    const machine = setupEffect({}).createMachine({
      initial: "on",
      states: {
        on: { on: { GO: { target: "polled-too-fast" } } },
        "polled-too-fast": {},
      },
    })
    const actor = createActor(machine).start()
    try {
      actor.send({ type: "GO" })
      expect(actor.getSnapshot().value).toBe("polled-too-fast")
    } finally {
      actor.stop()
    }
  })
})
