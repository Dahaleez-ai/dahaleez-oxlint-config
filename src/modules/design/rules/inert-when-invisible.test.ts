import { ruleTester } from "../../../../test/rule-tester.ts"
import { inertWhenInvisible } from "./inert-when-invisible.ts"

const imports = 'import { motion as M } from "motion/react"; '
const control = (attrs: string): string =>
  `${imports}<M.button animate={{opacity:0}} ${attrs}/>`
const focus = { messageId: "focus" }

ruleTester("tsx").run("inert-when-invisible", inertWhenInvisible, {
  valid: [
    "<motion.button animate={{opacity:0}}/>",
    'import {motion} from "other"; <motion.button animate={{opacity:0}}/>',
    `${imports}function View(M){return <M.button animate={{opacity:0}}/>}`,
    `${imports}<M.div animate={{opacity:0}}/>`,
    `${imports}<M.a animate={{opacity:0}}/>`,
    `${imports}<M.input type="hidden" animate={{opacity:0}}/>`,
    `${imports}<M.button initial={{opacity:0}} exit={{opacity:0}} animate={{opacity:1}}/>`,
    `${imports}<M.button animate={{opacity:shown ? 1 : 0}}/>`,
    `${imports}<M.button animate={{opacity:0,...other}}/>`,
    `${imports}<M.button animate={{opacity:0,transitionEnd:{display:"none"}}}/>`,
    `${imports}<section inert><M.button animate={{opacity:0}}/></section>`,
    control('className="focus-visible:opacity-100!"'),
    control('className="group-focus-within:opacity-100!"'),
    control("disabled"),
    control("hidden"),
    control("inert={hidden}"),
    control("tabIndex={-1}"),
    control("tabIndex={index}"),
    control("whileFocus={{opacity:1}}"),
    control('style={{display:"none"}}'),
    control('className="invisible"'),
    control("{...props}"),
    control("onAnimationComplete={hide}"),
  ],
  invalid: [
    { code: control(""), errors: [focus] },
    {
      code: control('inert={false} disabled={false} aria-hidden="true"'),
      errors: [focus],
    },
    { code: control('style={{pointerEvents:"none"}}'), errors: [focus] },
    {
      code: 'import * as FM from "framer-motion"; const fade = {opacity: 0} as const; <FM.m.a href="/help" animate={fade}/>',
      errors: [focus],
    },
    {
      code: `${imports}const Item = M.div; <Item tabIndex={0} animate={{opacity:"0"}}/>`,
      errors: [focus],
    },
    {
      code: `${imports}<M.input type="text" animate={{opacity:0}}/>`,
      errors: [focus],
    },
  ],
})
