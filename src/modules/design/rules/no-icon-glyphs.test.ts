import { ruleTester } from "../../../../test/rule-tester.ts"
import { noIconGlyphs } from "./no-icon-glyphs.ts"

const options = [
  { components: [{ name: "Action", from: "ui", iconOnly: true }] },
]
const imports = 'import { Action as A } from "ui"; '
const errors = [{ messageId: "glyph" }]

ruleTester("tsx").run("no-icon-glyphs", noIconGlyphs, {
  valid: [
    "const loop = <>{loop}</>; <button>{loop}</button>",
    "<button>Next →</button>",
    "<button><kbd>→</kbd></button>",
    "<button>+</button>",
    "<p>x → y</p>",
    "<button>{symbol}</button>",
    '<button aria-label="Next"><Arrow/></button>',
    'h.button.children("Previous ←")',
    { code: `${imports}function View(A){return <A>→</A>}`, options },
    { code: `${imports}<A><Arrow/></A>`, options },
  ],
  invalid: [
    {
      code: '<button aria-label="Next">→</button>',
      errors: [{ messageId: "glyph", line: 1, column: 26, endColumn: 27 }],
    },
    {
      code: 'const arrow = "➜"; h.button.children(arrow)',
      errors: [{ messageId: "glyph", line: 1, column: 37, endColumn: 42 }],
    },
    { code: '<a href="/next">›</a>', errors },
    { code: `${imports}<A>✓</A>`, options, errors },
    { code: `${imports}A(h,{}).children("←")`, options, errors },
  ],
})
