import { ruleTester } from "../../../../test/rule-tester.ts"
import { noWeakenedLint } from "./no-weakened-lint.ts"

const filename = "oxlint.config.mts"
const key = "@dahaleez/design/use-tokens"
const options = [{ protectedRules: [key] }]
const config = (setting: string): string =>
  `export default {overrides:[{files:["**/*"],rules:{"${key}":${setting}}}]}`

ruleTester().run("no-weakened-lint", noWeakenedLint, {
  valid: [
    { filename, code: config('"off"') },
    { code: config('"off"'), options },
    { filename, code: config('["error",{}]'), options },
    {
      filename,
      code: 'export default {rules:{"@dahaleez/design/other":"warn"}}',
      options,
    },
    {
      code: "// oxlint-disable-next-line unrelated -- temporary exception\nrun()",
      options,
    },
  ],
  invalid: [
    ...['"off"', '"warn"', '["allow"]', "[1, {}]", "0"].map((setting) => ({
      filename,
      code: config(setting),
      options,
      errors: [{ messageId: "severity" }],
    })),
    {
      filename,
      code: `const down = ["warn"] as const; ${config("down")}`,
      options,
      errors: [{ messageId: "severity" }],
    },
    {
      code: `// oxlint-disable-next-line ${key} -- reason\nrun()`,
      options,
      errors: [{ messageId: "disable" }],
    },
    {
      code: `/* eslint-disable ${key} */\nrun()`,
      options,
      errors: [{ messageId: "disable" }],
    },
  ],
})
