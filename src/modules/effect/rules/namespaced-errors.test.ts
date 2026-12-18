import { ruleTester } from "../../../../test/rule-tester.ts"
import { namespacedErrors } from "./namespaced-errors.ts"

const source = (tag: string): string =>
  `import {Schema as S} from "effect"; class ReadError extends S.TaggedError<ReadError>()(${
    tag
  },{}){}`
ruleTester("ts").run("namespaced-errors", namespacedErrors, {
  valid: [
    source('"Storage.ReadError"'),
    source('"@app/db/ReadError"'),
    { code: source('"ReadError"'), options: [{ legacy: ["ReadError"] }] },
    'const Schema = other; class ReadError extends Schema.TaggedError()("ReadError",{}){}',
  ],
  invalid: ['"ReadError"', "tag", '"Storage."', '"@bad"'].map((tag) => ({
    code: source(tag),
    errors: [{ messageId: "namespace" }],
  })),
})
