import { ruleTester } from "../../../../test/rule-tester.ts"
import { cachePolicy } from "./cache-policy.ts"

const prefix = 'import {Cache as C, ScopedCache} from "effect"; '
ruleTester("ts").run("cache-policy", cachePolicy, {
  valid: [
    "C.make({capacity:1,timeToLive:Duration.infinity,lookup})",
    "const settings={capacity:2,timeToLive}; C.makeWith(load,{...settings})",
    "ScopedCache.makeWith({timeToLive:ttl,capacity:2,lookup})",
    "C.make({...unknown,lookup})",
    "function f(C){C.make({})}",
    "const Infinity=5; C.make({capacity:Infinity, timeToLive})",
    "C.make({capacity:Infinity,...options,timeToLive})",
  ].map((line) => prefix + line),
  invalid: [
    ...[
      "C.make({capacity:1,lookup})",
      "const a={lookup,capacity:1}; const b={...a}; C.make(b)",
      "ScopedCache.makeWith({lookup,timeToLive:undefined})",
      "C.makeWith(load,{...options,timeToLive:void 0})",
    ].map((line) => ({
      code: prefix + line,
      errors: [{ messageId: "lifetime" }],
    })),
    {
      code: 'import {makeWith} from "effect/Cache"; const capacity=Number.POSITIVE_INFINITY; makeWith(load,{capacity,timeToLive})',
      errors: [{ messageId: "capacity" }],
    },
    {
      code: `${prefix}const cfg={capacity: Infinity}; C.make({...cfg,lookup})`,
      errors: [{ messageId: "lifetime" }, { messageId: "capacity" }],
    },
  ],
})
