import { ruleTester } from "../../../../test/rule-tester.ts"
import { uniqueLayoutId } from "./unique-layout-id.ts"

const imports = 'import { motion as M, LayoutGroup } from "motion/react"; '
const repeated = { messageId: "repeated" }

ruleTester("tsx").run("unique-layout-id", uniqueLayoutId, {
  valid: [
    '[1,2].map(i => <motion.div layoutId="tab"/>)',
    'import { motion } from "other"; [1,2].map(i => <motion.div layoutId="tab"/>)',
    'import type { motion } from "motion/react"; [1,2].map(i => <motion.div layoutId="tab"/>)',
    'import { type m } from "framer-motion"; [1,2].map(i => <m.div layoutId="tab"/>)',
    `${imports}function Items(M){ return [1,2].map(i => <M.li layoutId="tab"/>) }`,
    `${imports}[1,2].map(i => <M.li layoutId={String(i)}/>)`,
    `${imports}[1,2].map(i => i === selected && <M.div layoutId="tab"/>)`,
    `${imports}[1,2].map(i => <li>{i === selected ? <M.div layoutId="tab"/> : null}</li>)`,
    `${imports}[1,2].map(i => <LayoutGroup id={i}><M.div layoutId="tab"/></LayoutGroup>)`,
    `${imports}[1,2].map(i => <M.div layoutId="tab" {...attrs}/>)`,
    `${imports}[1].map(i => <M.div layoutId="tab"/>)`,
    `${imports}[1,2].map(i => <M.div layoutId="tab"/>)[active]`,
    `${imports}[1,2].map(i => <M.div layoutId="tab"/>).at(0)`,
    `${imports}const tabs = [1,2].map(i => <M.div layoutId="tab"/>); tabs[active]`,
    `${imports}option.map(i => <M.div layoutId="tab"/>)`,
    `${imports}<><M.div layoutId="tab"/><M.div layoutId="tab"/></>`,
    `${imports}[1,2].map(i => <M.div layoutId={active ? "tab" : undefined}/>)`,
  ],
  invalid: [
    {
      code: `${imports}[1,2].map(i => <M.div layoutId="tab" key={i}/>)`,
      errors: [repeated],
    },
    {
      code: 'import * as FM from "framer-motion"; const id = "bar" as const; const items = [1,2]; items.map(i => <li><FM.m.div layoutId={id}/></li>)',
      errors: [repeated],
    },
    {
      code: `${imports}const Row = M.li; function Rows(items: readonly string[]){return items.map(item => { return <Row layoutId="tab"/> })}`,
      errors: [repeated],
    },
    {
      code: `${imports}const fx = M; [1,2].map(i => <><fx.div layoutId="line"/></>)`,
      errors: [repeated],
    },
  ],
})
