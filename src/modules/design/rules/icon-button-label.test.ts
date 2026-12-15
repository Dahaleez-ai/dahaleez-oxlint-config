import { ruleTester } from "../../../../test/rule-tester.ts"
import { iconButtonLabel } from "./icon-button-label.ts"

const errors = [{ messageId: "name" }]
const options = [
  { components: [{ name: "Action", from: "ui", iconOnly: true }] },
]
const imports = 'import {Action as A} from "ui"; '

ruleTester("tsx").run("icon-button-label", iconButtonLabel, {
  valid: [
    '<button aria-label="حذف"><svg/></button>',
    '<button aria-labelledby="title"><DeleteIcon/></button>',
    '<button title="Close"><svg/></button>',
    '<button aria-label={t("close")}><svg/></button>',
    '<button><svg/><span className="sr-only">Close</span></button>',
    '<button><svg/><span className="sr-only">{label}</span></button>',
    '<button><svg/><span className="hidden md:block">Save</span></button>',
    '<button><svg aria-label="Delete"/></button>',
    "<button><svg><title>Delete</title></svg></button>",
    '<button><img alt="Delete"/></button>',
    "<button><svg/>حفظ</button>",
    '<button><svg/>{active ? "Stop" : "Play"}</button>',
    "<button><svg/>{children}</button>",
    "<button><svg/><Caption/></button>",
    "<button><svg {...attrs}/></button>",
    "<button {...attrs}><svg/></button>",
    "<button><Spinner/></button>",
    "<button/>",
    "<button><span/></button>",
    "<section inert><div><button><svg/></button><button><TrashIcon/></button></div></section>",
    "<div inert={loading}><button><svg/></button></div>",
    "<button aria-hidden><svg/></button>",
    "<button hidden><svg/></button>",
    "<button dangerouslySetInnerHTML={content}/>",
    "<Button><svg/></Button>",
    'h.button.attr("aria-label",label).children(h.svg)',
    'h.div.attr("inert","").children(h.button.children(h.svg))',
    'h.button.children(h.svg,h.span.class("sr-only").children("حفظ"))',
    { code: `${imports}<A aria-label="Save"/>`, options },
    { code: `${imports}<div inert><A/></div>`, options },
    { code: `${imports}function view(A){return <A/>}`, options },
    { code: `${imports}A(h,{label:"Save"})`, options },
  ],
  invalid: [
    { code: `${imports}<A><svg/></A>`, options, errors },
    { code: `${imports}A(h,{}).children(h.svg)`, options, errors },
    {
      code: `${imports}import { Trash } from "icons"; <A><Trash/></A>`,
      options: [
        {
          components: [
            { name: "Action", from: "ui", icon: { sources: ["icons"] } },
          ],
        },
      ],
      errors,
    },
    {
      code: "<button><svg/></button>",
      errors: [{ messageId: "name", line: 1, column: 0 }],
    },
    { code: '<button aria-label="  "><TrashIcon/></button>', errors },
    {
      code: '<button><span><svg><path d="M0 0"/></svg></span></button>',
      errors,
    },
    {
      code: "<button><svg aria-hidden/><span hidden>Close</span></button>",
      errors,
    },
    {
      code: '<button><svg/><span className="hidden">حفظ</span></button>',
      errors,
    },
    {
      code: '<button><svg/><span aria-hidden="true">Save</span></button>',
      errors,
    },
    { code: '<button><img alt=""/></button>', errors },
    { code: '<span role="button"><svg/></span>', errors },
    {
      code: 'import { Trash as Delete } from "lucide-react"; <button><Delete/></button>',
      errors,
    },
    {
      code: "<section inert={false}><button><svg/></button></section>",
      errors,
    },
    { code: "h.button.children(h.svg)", errors },
    {
      code: 'h.button.children(h.svg,h.span.class("hidden").children("Save"))',
      errors,
    },
    { code: `${imports}<A/>`, options, errors },
    { code: `${imports}A(h,{})`, options, errors },
  ],
})
