import { ruleTester } from "../../../../test/rule-tester.ts"
import { noMeasureOnAnimated } from "./no-measure-on-animated.ts"

const imports =
  'import {motion as M} from "motion/react"; import measure from "react-use-measure"; '
const setup = `${imports}const [ref, bounds] = measure(); `
const measure = { messageId: "measure" }

ruleTester("tsx").run("no-measure-on-animated", noMeasureOnAnimated, {
  valid: [
    `${setup}<M.div animate={{height:bounds.height}}><div ref={ref}/></M.div>`,
    `${setup}<M.div ref={ref} animate={{width:bounds.height}}/>`,
    `${setup}<M.div ref={ref} animate={{height:bounds.height,...override}}/>`,
    `${setup}<M.div ref={ref} animate={{height:bounds.height}} {...props}/>`,
    `${setup}const [other, size] = measure(); <M.div ref={ref} animate={{height:size.height}}/>`,
    `${setup}function View(bounds){return <M.div ref={ref} animate={{height:bounds.height}}/>}`,
    `${setup}function View(ref){return <M.div ref={ref} animate={{height:bounds.height}}/>}`,
    `${setup}function View(M){return <M.div ref={ref} animate={{height:bounds.height}}/>}`,
    `${imports}function View(measure){const [ref,{height}] = measure(); return <M.div ref={ref} animate={{height}}/>}`,
    `${imports}const [ref,{height}] = measure(); function View(height){return <M.div ref={ref} animate={{height}}/>}`,
    `${imports}const [ref,{width:height}] = measure(); <M.div ref={ref} animate={{height}}/>`,
    'import {motion} from "motion/react"; import useMeasure from "other"; const [ref,box] = useMeasure(); <motion.div ref={ref} animate={{height:box.height}}/>',
    `${setup}<motion.div ref={ref} animate={{height:bounds.height}}/>`,
  ],
  invalid: [
    {
      code: `${setup}<M.div ref={ref} animate={{height:bounds.height}}/>`,
      errors: [{ ...measure, data: { axis: "height" } }],
    },
    {
      code: `${imports}const [ref,{width:w}] = measure(); <M.div ref={ref} animate={{width:w}}/>`,
      errors: [measure],
    },
    {
      code: `${setup}const target = {width:bounds["width"]}; const alias = ref; <M.div ref={alias} animate={target}/>`,
      errors: [measure],
    },
    {
      code: 'import * as FM from "framer-motion"; import {useMeasure as read} from "react-use"; const [ref,{height,width}] = read(); <FM.m.div ref={ref} animate={{height,width}}/>',
      errors: [measure, measure],
    },
    {
      code: 'import {m} from "motion/react"; import * as Hooks from "react-use"; const [ref,box] = Hooks.useMeasure(); const height = box.height; <m.div ref={ref} animate={{height}}/>',
      errors: [measure],
    },
  ],
})
