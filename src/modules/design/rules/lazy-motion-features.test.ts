import { ruleTester } from "../../../../test/rule-tester.ts"
import { lazyMotionFeatures } from "./lazy-motion-features.ts"

const imports =
  'import { LazyMotion as Lazy, m as M, motion, domAnimation as light, domMax } from "motion/react"; '
const render = (child: string): string =>
  `${imports}<Lazy features={light}>${child}</Lazy>`
const bundle = { messageId: "bundle" }

ruleTester("tsx").run("lazy-motion-features", lazyMotionFeatures, {
  valid: [
    render("<motion.div layout/>"),
    render("<M.div onPan={enabled && handler}/>"),
    render("<M.div animate={{opacity:1}} whileHover={{scale:1.2}}/>"),
    render(
      "<M.div layout={false} drag={false} layoutId={undefined} onPan={undefined}/>"
    ),
    render("<M.div layout={enabled} {...props}/>"),
    render("<Lazy features={domMax}><M.div drag/></Lazy>"),
    render("<Lazy features={load}><M.div layout/></Lazy>"),
    render("<Wrapper><M.div layout/></Wrapper>"),
    render("<M.div layout={enabled}/>"),
    `${imports}<Lazy features={light} {...props}><M.div layout/></Lazy>`,
    `${imports}function Panel(light){return <Lazy features={light}><M.div layout/></Lazy>}`,
    `${imports}function Panel(M){return <Lazy features={light}><M.div layout/></Lazy>}`,
    'import { LazyMotion, domAnimation } from "other"; import { m } from "motion/react"; <LazyMotion features={domAnimation}><m.div layout/></LazyMotion>',
    'import { LazyMotion, m } from "motion/react"; import { domAnimation } from "other"; <LazyMotion features={domAnimation}><m.div drag/></LazyMotion>',
    `${imports}<Lazy features={light} content={<M.div layout/>}/>`,
    `${imports}<M.div drag/>`,
  ],
  invalid: [
    {
      code: render("<M.div layout drag/>"),
      errors: [{ ...bundle, data: { prop: "layout" } }],
    },
    { code: render('<div><M.div drag="x"/></div>'), errors: [bundle] },
    { code: render('<>{ok && <M.div layoutId="item"/>}</>'), errors: [bundle] },
    { code: render("<M.div onPanStart={start}/>"), errors: [bundle] },
    {
      code: 'import * as FM from "framer-motion"; const bundle = FM.domAnimation; <FM.LazyMotion features={bundle}><FM.m.div onPan={update}/></FM.LazyMotion>',
      errors: [bundle],
    },
    {
      code: `${imports}const Item = M.div; <Lazy features={light}><Item layout="position"/></Lazy>`,
      errors: [bundle],
    },
  ],
})
