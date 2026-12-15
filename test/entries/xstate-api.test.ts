import { readFileSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, join } from "node:path"

import { Array as Arr, Order, Schema } from "effect"
import { describe, expect, it } from "vitest"

import {
  ACTION_RESULT_KEYS,
  REJECTION_RESULT_KEYS,
  ACTOR_LOGIC_CREATORS,
  CHOICE_RESULT_KEYS,
  CHOICE_STATE_KEYS,
  CREATE_INVOKE_KEYS,
  DEPRECATED_EXPORTS,
  INVOKE_KEYS,
  LIFECYCLE_EVENTS,
  MACHINE_ONLY_KEYS,
  REMOVED_ACTOR_OPTIONS,
  REMOVED_EXPORTS,
  REMOVED_MACHINE_KEYS,
  REMOVED_MODULES,
  REMOVED_TRANSITION_KEYS,
  REPLACEMENT_EXPORTS,
  STATE_NODE_KEYS,
  STATE_TYPES,
  TRANSITION_KEYS,
  TRANSITION_RESULT_KEYS,
  XSTATE_VERSION,
} from "../../src/modules/xstate/internal/v6-api.ts"

const XSTATE_DIR = dirname(
  createRequire(import.meta.url).resolve("xstate/package.json")
)

const read = (...segments: Array<string>): string =>
  readFileSync(join(XSTATE_DIR, ...segments), "utf8")

const declarations = (file: string): string =>
  read("dist", "declarations", "src", file)

const depthChange = (char: string | undefined): number => {
  if (char === "{") {
    return 1
  }
  return char === "}" ? -1 : 0
}

/** The text between the `{` that `opener` ends with and its matching `}`, starting the search at `anchor`. */
const block = (source: string, anchor: string, opener: string): string => {
  const start = source.indexOf(anchor)
  expect(
    start,
    `xstate declarations no longer contain ${anchor}`
  ).toBeGreaterThanOrEqual(0)
  const open = source.indexOf(opener, start) + opener.lastIndexOf("{")
  let depth = 0
  for (let index = open; index < source.length; index += 1) {
    depth += depthChange(source[index])
    if (depth === 0) {
      return source.slice(open, index + 1)
    }
  }
  throw new Error(`unbalanced declaration after ${anchor}`)
}

/** Top-level members of a declaration block, each mapped to the first line of its type. */
const members = (body: string): Map<string, string> => {
  const result = new Map<string, string>()
  let depth = 0
  for (const line of body.split("\n")) {
    const member = /^\s+(\w+)\??: (.*)$/u.exec(line)
    if (depth === 1 && member?.[1] !== undefined) {
      result.set(member[1], (member[2] ?? "").replace(/;$/u, ""))
    }
    for (const char of line) {
      depth += depthChange(char)
    }
  }
  return result
}

const sorted = (keys: Iterable<string>): Array<string> =>
  Arr.sort(keys, Order.String)

const memberNames = (
  body: string,
  exclude: (type: string) => boolean = () => false
): Array<string> =>
  sorted(
    [...members(body)].flatMap(([name, type]) => (exclude(type) ? [] : [name]))
  )

const isNever = (type: string): boolean => type === "never"

const StabilityManifest = Schema.fromJsonString(
  Schema.Struct({
    entries: Schema.Array(
      Schema.Struct({
        entry: Schema.String,
        package: Schema.String,
        exports: Schema.Array(
          Schema.Struct({ name: Schema.String, deprecated: Schema.Boolean })
        ),
      })
    ),
  })
)

const stability = (): typeof StabilityManifest.Type.entries =>
  Schema.decodeSync(StabilityManifest)(read("docs", "api-stability.json"))
    .entries

const PackageManifest = Schema.fromJsonString(
  Schema.Struct({
    version: Schema.String,
    exports: Schema.optional(Schema.Record(Schema.String, Schema.Unknown)),
  })
)

const decodePackageManifest = Schema.decodeSync(PackageManifest)

const xstateManifest = (): typeof PackageManifest.Type =>
  decodePackageManifest(read("package.json"))

const exportedSubpaths = (): Array<string> =>
  Object.keys(xstateManifest().exports ?? {})

const isMachineOnlyKey = (key: string): boolean =>
  !REMOVED_MACHINE_KEYS.has(key) && !STATE_NODE_KEYS.has(key)

const quotedLiterals = (type: string | undefined): Array<string> =>
  (type?.match(/'(\w+)'/gu) ?? []).map((literal) => literal.slice(1, -1))

const exportsOf = (entry: string): Map<string, boolean> => {
  const found = stability().find((candidate) => candidate.entry === entry)
  expect(found, `api-stability.json has no entry ${entry}`).toBeDefined()
  return new Map(
    found?.exports.map(({ name, deprecated }) => [name, deprecated])
  )
}

describe(`the plugin's v6 API matches the installed xstate@${XSTATE_VERSION}`, () => {
  it("resolves the pinned xstate version", () => {
    expect(xstateManifest().version).toBe(XSTATE_VERSION)
  })

  it("bans only names xstate no longer exports and recommends only names it does", () => {
    const root = exportsOf("packages/core/src/index.ts")
    expect(
      [...REMOVED_EXPORTS.keys()].filter((name) => root.has(name))
    ).toStrictEqual([])
    const recommended = [...REPLACEMENT_EXPORTS, ...ACTOR_LOGIC_CREATORS]
    expect(
      recommended.filter((name) => root.get(name) !== false)
    ).toStrictEqual([])
  })

  it("flags only exports that are still present and marked deprecated", () => {
    for (const [module, names] of DEPRECATED_EXPORTS) {
      const entry = stability().find(
        (candidate) => candidate.package === module
      )
      expect(entry, `api-stability.json has no ${module} entry`).toBeDefined()
      const deprecatedByName = new Map(
        entry?.exports.map(({ name, deprecated }) => [name, deprecated])
      )
      for (const name of names.keys()) {
        expect(deprecatedByName.get(name), `${module} ${name}`).toBe(true)
      }
    }
  })

  it("bans only xstate subpaths that the package does not export", () => {
    const exported = exportedSubpaths()
    const subpaths = [...REMOVED_MODULES.keys()].flatMap((module) =>
      module.startsWith("xstate/")
        ? [`./${module.slice("xstate/".length)}`]
        : []
    )
    expect(
      subpaths.filter((subpath) => exported.includes(subpath))
    ).toStrictEqual([])
  })

  it("accepts exactly the declared state node, choice state and machine keys", () => {
    const v6 = declarations("types.v6.d.ts")
    expect(
      memberNames(
        block(v6, "export interface Next_RegularStateNodeConfig<", "{\n"),
        isNever
      )
    ).toStrictEqual(sorted(STATE_NODE_KEYS))
    expect(
      memberNames(
        block(v6, "export interface Next_ChoiceStateNodeConfig<", "{\n"),
        isNever
      )
    ).toStrictEqual(sorted(CHOICE_STATE_KEYS))
    const machineOwn = memberNames(
      block(v6, "'output' | 'schemas'> & {", "{\n")
    )
    expect(machineOwn.filter((key) => isMachineOnlyKey(key))).toStrictEqual(
      sorted([...MACHINE_ONLY_KEYS].filter((key) => key !== "context"))
    )
    expect(v6).toMatch(/\n {4}context: InitialContext</u)
    const typeMember = members(
      block(v6, "export interface Next_RegularStateNodeConfig<", "{\n")
    ).get("type")
    expect(sorted([...quotedLiterals(typeMember), "choice"])).toStrictEqual(
      sorted(STATE_TYPES)
    )
  })

  it("accepts exactly the declared transition, result and invoke keys", () => {
    const v6 = declarations("types.v6.d.ts")
    const core = declarations("types.d.ts")
    expect(
      memberNames(
        block(
          declarations("rejections.d.ts"),
          "export type RejectionResult<",
          "= {"
        ),
        isNever
      )
    ).toStrictEqual(sorted(REJECTION_RESULT_KEYS))
    expect(
      sorted(
        new Set([
          ...memberNames(block(v6, "type Next_StaticTransitionConfig<", "{\n")),
          ...memberNames(
            block(v6, "export type Next_TransitionConfigOrTarget<", "| {\n")
          ),
        ])
      )
    ).toStrictEqual(sorted(TRANSITION_KEYS))
    expect(
      memberNames(
        block(core, "export type TransitionConfigFunction<", ") => {\n"),
        isNever
      )
    ).toStrictEqual(sorted(TRANSITION_RESULT_KEYS))
    expect(
      memberNames(block(core, "export type Action<", ") => {\n"))
    ).toStrictEqual(sorted(ACTION_RESULT_KEYS))
    expect(
      memberNames(block(v6, "type Next_ChoiceTarget<", "{\n"))
    ).toStrictEqual(sorted(CHOICE_RESULT_KEYS))
    expect(
      sorted([
        ...memberNames(
          block(v6, "export interface Next_InvokeConfigBase<", "{\n")
        ),
        ...memberNames(block(v6, "export type Next_InvokeConfig<", "& {\n")),
      ])
    ).toStrictEqual(sorted(INVOKE_KEYS))
    const createInvoke = declarations("setup.d.ts")
    const asyncInvoke = createInvoke.slice(
      createInvoke.indexOf("export type CreateAsyncInvokeConfig<")
    )
    expect(
      [...CREATE_INVOKE_KEYS].filter((key) => !INVOKE_KEYS.has(key))
    ).toStrictEqual(["schemas"])
    expect(asyncInvoke.slice(0, asyncInvoke.indexOf("\nexport ", 1))).toMatch(
      /\n {4}schemas\?: \{/u
    )
  })

  it("names only removed keys and lifecycle events that the bundled v6 docs describe", () => {
    const migration = read("docs", "xstate-v5-to-v6.md")
    const removedKeys = [
      ...REMOVED_MACHINE_KEYS.keys(),
      ...REMOVED_TRANSITION_KEYS.keys(),
      ...REMOVED_ACTOR_OPTIONS.keys(),
    ]
    expect(
      removedKeys.filter((key) => !migration.includes(`\`${key}\``))
    ).toStrictEqual([])
    const lifecycleDocs =
      read("docs", "transitions.md") + read("docs", "invoke.md")
    expect(
      [...LIFECYCLE_EVENTS.keys()].filter(
        (event) => !lifecycleDocs.includes(`\`${event}\``)
      )
    ).toStrictEqual([])
  })
})
