import { ruleTester } from "../../../../test/rule-tester.ts"
import { noArrayReverse } from "./no-array-reverse.ts"

const filename = "packages/core/src/reverse.ts"
const settings = { dahaleez: { typeAware: false } }

ruleTester("ts").run("no-array-reverse", noArrayReverse, {
  valid: [
    {
      code: "type Other = {reverse: () => string} & {name: string}\nexport const go = (o: Other) => o.reverse()",
    },
    {
      code: "export const go = <T extends string[], U extends {reverse: () => void}>(o: T | U) => o.reverse()",
    },
    {
      code: "export const adapter = <T extends { reverse: () => string }>(obj: T) => obj.reverse()",
    },
    {
      code: 'import { Array as A } from "effect"\nexport const copy = A.reverse([1,2])',
    },
    {
      code: 'import * as A from "effect/Array"\nexport const copy = A.reverse([1,2])',
      settings,
    },
    {
      code: 'import * as E from "effect"\nexport const copy = E.Array.reverse([1,2])',
    },
    { code: "export const copy = [1, 2].toReversed()" },
    {
      code: "declare const table: { reverse: () => string }\nexport const name = table.reverse()",
    },
    { code: "declare const table: { reverse: () => void }\ntable.reverse()" },
    {
      code: "declare const list: number[] | { reverse: () => void }\nlist.reverse()",
    },
    {
      code: 'declare const list: number[], key: "reverse" | "pop"\nlist[key]()',
    },
  ].map((test) => ({ ...test, filename })),
  invalid: [
    { code: "export const go = <T extends string[]>(o?: T) => o?.reverse()" },
    {
      code: "export const go = <T extends string[], U extends number[]>(o: T | U) => o.reverse()",
    },
    {
      code: 'import type { Brand } from "effect"\nexport const go = (o: Array<number> & Brand.Brand<"Ids">) => o.reverse()',
    },
    {
      code: "export const go = (o: [number, string] & {tag: string}) => o.reverse()",
    },
    {
      code: "export const mutate = <T extends number[]>(xs: T) => xs.reverse()",
    },
    {
      code: 'export const mutate = <T extends number[] | string[]>(xs: T) => xs["reverse"]()',
    },
    { code: "const list = [1,2]\nlist.reverse()" },
    { code: "export const copy = (rows: Array<number>) => rows.reverse()" },
    { code: 'declare const list: [string, number]\nlist["reverse"]()' },
    { code: "declare const list: string[] | undefined\nlist?.reverse()" },
    { code: "declare const list: string[] | number[]\nlist.reverse?.()" },
    {
      code: 'import * as A from "effect/Array"\nexport const flip = (A: number[]) => A.reverse()',
    },
    { code: "export const list = [1,2].reverse()", settings },
  ].map((test) => ({
    ...test,
    filename,
    errors: [{ messageId: "noArrayReverse" }],
  })),
})
