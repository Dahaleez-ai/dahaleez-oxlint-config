import { ruleTester } from "../../../../test/rule-tester.ts"
import { labelInName } from "./label-in-name.ts"

const errors = [{ messageId: "label" }]

ruleTester("tsx").run("label-in-name", labelInName, {
  valid: [
    '<button className="sr-only" aria-label="Delete">Remove</button>',
    '<button aria-label="Save"><svg><title>Disk</title></svg>Save</button>',
    '<button aria-label="Home"><span lang="fr">Accueil</span></button>',
    '<button aria-label="Save document">Save</button>',
    '<button aria-label="save changes now">SAVE <strong>Changes</strong>…</button>',
    '<button aria-label="حفظ المستند">حِفْظ</button>',
    '<button aria-label="Save">حفظ</button>',
    '<button aria-label="حفظ">Save</button>',
    '<button aria-label="Submit">حفظ Save</button>',
    '<button aria-label="Open"><span className="sr-only">Menu</span>Open</button>',
    '<button aria-label="Open"><span hidden>Other</span>Open</button>',
    '<button aria-label="Open"><span aria-hidden>+</span>Open</button>',
    '<button aria-label="Delete"><svg/></button>',
    '<button aria-label="Next">→</button>',
    '<button aria-label="  ">Go</button>',
    "<button aria-label={translated}>Delete</button>",
    '<button aria-label="Remove">{t("delete")}</button>',
    '<button aria-label="Remove">Delete {name}</button>',
    '<button aria-label="Remove"><Translation/></button>',
    '<button aria-label="Remove" aria-labelledby="name">Delete</button>',
    '<button aria-label="Remove" {...props}>Delete</button>',
    '<button inert aria-label="Remove">Delete</button>',
    '<a aria-label="Go">Next</a>',
    '<Button aria-label="Save">Discard</Button>',
    'const loop=<>{loop}</>; <button aria-label="Save">{loop}</button>',
    'h.button.attr("aria-label","Save changes").children(h.span.children("Save"))',
    'h.a.attr("href","/").attr("aria-label","Home").children(label)',
    'h.button.attr("aria-label","Delete").children("حذف")',
  ],
  invalid: [
    {
      code: '<button aria-label="Delete">Save</button>',
      errors: [{ messageId: "label", line: 1, column: 19 }],
    },
    { code: '<a href="/" aria-label="Menu">Home</a>', errors },
    {
      code: '<div role="button" aria-label="فتح"><span>حفظ</span></div>',
      errors,
    },
    {
      code: 'const name="Submit"; <button aria-label={name}><>Save <b>now</b></></button>',
      errors,
    },
    { code: 'h.button.attr("aria-label","Open").children("Save")', errors },
    {
      code: 'h.a.attrs({href:"/","aria-label":"حذف"}).children(h.span.children("حفظ"))',
      errors,
    },
  ],
})
