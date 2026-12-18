import { expect, it } from "vitest"

import { assertUniqueErrorTags } from "./error-tags.ts"

const original =
  'import {Schema as S} from "effect"; export class A extends S.TaggedError<A>()("Store.A",{}){}'
it("compares error identities across a project, independently per invocation", () => {
  for (const duplicate of [
    'import * as FX from "effect"; class B extends FX.Schema.TaggedError()("Store.A",{}){}',
    'import {TaggedError as E} from "effect/Schema"; export const B=class extends E()("Store.A",{}){}',
    'import * as S from "effect/Schema"; export default class B extends S["TaggedError"]()(`Store.A`,{}){}',
  ]) {
    expect(() =>
      assertUniqueErrorTags([
        ["a.ts", original],
        ["b.ts", duplicate],
      ])
    ).toThrow("Store.A occurs in a.ts and b.ts")
  }
  expect(() =>
    assertUniqueErrorTags([
      ["a.ts", original],
      ["b.ts", original.replace("effect", "other")],
    ])
  ).not.toThrow()
  expect(() => assertUniqueErrorTags([["broken.ts", "class {"]])).toThrow(
    "broken.ts"
  )
})
