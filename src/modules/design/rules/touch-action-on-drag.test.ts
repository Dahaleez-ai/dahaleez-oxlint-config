import { ruleTester } from "../../../../test/rule-tester.ts"
import { touchActionOnDrag } from "./touch-action-on-drag.ts"

const imports = 'import {motion as M} from "motion/react"; '
const panel = (attrs: string): string =>
  `${imports}<M.div onPan={move} ${attrs}/>`
const touch = { messageId: "touch" }

ruleTester("tsx").run("touch-action-on-drag", touchActionOnDrag, {
  valid: [
    "<motion.div onPan={move}/>",
    'import {motion} from "other"; <motion.div onPan={move}/>',
    `${imports}function View(M){return <M.div onPan={move}/>}`,
    `${imports}<M.div drag/>`,
    `${imports}<M.div onPan={undefined}/>`,
    `${imports}<div className="touch-none"><M.div onPan={move}/></div>`,
    `${imports}<div style={{touchAction:"pan-x"}}><M.div onPan={move}/></div>`,
    `${imports}<M.div onPan={enabled ? move : undefined}/>`,
    `${imports}<M.div onPan={move} drag="x" dragListener={false} className="touch-pan-y"/>`,
    panel("drag"),
    panel('drag="x"'),
    panel('style={{touchAction:"pan-y"}}'),
    panel('style={{touchAction:"none"}}'),
    panel('className="touch-none"'),
    panel('className="custom-gesture"'),
    panel("style={style}"),
    panel("style={{...style}}"),
    panel("className={classes}"),
    panel("{...attrs}"),
  ],
  invalid: [
    { code: panel(""), errors: [touch] },
    { code: panel('drag="x" dragListener={false}'), errors: [touch] },
    { code: panel('style={{touchAction:"auto"}}'), errors: [touch] },
    { code: panel("drag={false} style={{x}}"), errors: [touch] },
    {
      code: 'import * as FM from "framer-motion"; <FM.m.section onPan={(_, info) => move(info.offset)}/>',
      errors: [touch],
    },
  ],
})
