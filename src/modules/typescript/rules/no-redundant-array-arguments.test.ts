import { ruleTester } from "../../../../test/rule-tester.ts"
import { noRedundantArrayArguments } from "./no-redundant-array-arguments.ts"

const filename = "packages/core/src/rows.ts"
const settings = { dahaleez: { typeAware: false } }

ruleTester("ts").run(
  "no-redundant-array-arguments",
  noRedundantArrayArguments,
  {
    valid: [
      { code: "const xs=[1]; xs.splice(0,xs.length,2)" },
      { code: "const xs=[1]; xs.splice(0,undefined)" },
      { code: "const xs=[1]; xs.splice(0,1)" },
      { code: "const xs=[1]; const ys=[1]; xs.splice(0,ys.length)" },
      { code: "let xs=[1]; xs.splice((xs=[]).length,xs.length)" },
      { code: "const xs=[1]; xs.splice(...[0],Infinity)" },
      { code: "export const f = (Infinity:number)=>[1].splice(0,Infinity)" },
      { code: "export const f = (x:{flat:(n:number)=>number})=>x.flat(1)" },
      {
        code: "declare const list: {length:number;splice:(start:number,count:number)=>void}; list.splice(0,list.length)",
      },
      {
        code: "declare const xs: number[] | {flat:(n:number)=>number};xs.flat(1)",
      },
      { code: "[[[1]]].flat(2)" },
      { code: "const xs=[1]; xs.splice(0,xs.length);xs.flat(1)", settings },
    ].map((test) => ({ ...test, filename })),
    invalid: [
      {
        code: "const xs=[1]; xs.splice(0,xs.length)",
        errors: [{ messageId: "splice" }],
      },
      {
        code: "export const f = <T extends number[]>(xs:T,start:number)=>xs.splice(start,Infinity)",
        errors: [{ messageId: "splice" }],
      },
      {
        code: "export const f = (xs?: ReadonlyArray<number[]>)=>xs?.flat(1)",
        errors: [{ messageId: "flat" }],
      },
      {
        code: 'const xs=[1]; xs["splice"](0,xs["length"]); xs.flat(1)',
        errors: [{ messageId: "splice" }, { messageId: "flat" }],
      },
      {
        code: "[[1]].flat(1); [1,2].splice(0, Infinity)",
        settings,
        errors: [{ messageId: "flat" }, { messageId: "splice" }],
      },
    ].map((test) => ({ ...test, filename })),
  }
)
