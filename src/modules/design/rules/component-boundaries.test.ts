import { ruleTester } from "../../../../test/rule-tester.ts"
import { componentBoundaries } from "./component-boundaries.ts"

const options = [{ publicModules: ["@app/ui", "@app/ui/icons"] }]

ruleTester("tsx").run("component-boundaries", componentBoundaries, {
  valid: [
    'import {Button} from "@app/ui/button"',
    { code: 'import {Button as B} from "@app/ui"; const view = <B/>', options },
    {
      code: 'import type {Props} from "@app/ui/internal"; import {type Icon} from "@app/ui/src"',
      options,
    },
    {
      code: 'import * as Icons from "@app/ui/icons"; import {Button} from "@app/ui-other/button"',
      options,
    },
    { code: "const ui = {Button: 0}", options },
  ],
  invalid: [
    {
      code: 'import {Button as B} from "@app/ui/internal/button"',
      options,
      errors: [{ messageId: "internal" }],
    },
  ],
})
