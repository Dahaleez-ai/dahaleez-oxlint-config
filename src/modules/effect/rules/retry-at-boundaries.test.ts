import { ruleTester } from "../../../../test/rule-tester.ts"
import { retryAtBoundaries } from "./retry-at-boundaries.ts"

ruleTester("ts").run("retry-at-boundaries", retryAtBoundaries, {
  valid: [
    'import {Effect as E} from "effect"; E.repeat(work,schedule)',
    'import {Effect} from "effect"; function test(Effect){Effect.retry(work,policy)}',
    'import {retry} from "other"; retry(work)',
  ],
  invalid: [
    'import {Effect as E} from "effect"; work.pipe(E.retry(policy))',
    'import {retryOrElse as retry} from "effect/Effect"; retry(work, policy, fallback)',
    'import * as H from "effect/http"; H.HttpClient.retryTransient(client, options)',
    'import { Stream } from "effect"; const again = Stream.retry',
  ].map((code) => ({ code, errors: [{ messageId: "boundary" }] })),
})
