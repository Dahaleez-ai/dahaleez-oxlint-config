import { ruleTester } from "../../../../test/rule-tester.ts"
import { requireReadableClasses } from "./require-readable-classes.ts"

const opaque = { messageId: "opaque" }
const spread = { messageId: "spread" }
const component = { from: "@ui", name: "Action", allowRestyling: true }
const alias = 'import { Action as Save } from "@ui"; '
const kit = 'import { Toggle as Switch } from "effect/ui/kit"; '
const variants = 'import { cva as variant } from "class-variance-authority"; '
const exceptions = [
  {
    allowComponentSpreads: true,
    allowHelpers: ["recipe"],
    allowPassthrough: ["extra"],
  },
]

ruleTester("tsx").run("require-readable-classes", requireReadableClasses, {
  valid: [
    {
      code: `${alias}Save(h,state,{class:"flex"})`,
      options: [{ components: [component] }],
      settings: { effectOptionsIndex: { "@ui": { Action: 2 } } },
    },
    'import {cva as define} from "cva"; const button = define({base:"inline",variants:{size:{sm:"p-2",md:"p-4"}}}); <button className={button({size})}/>',
    '<div className={(isText ? "text-" : "bg-") + tone}/>',
    'const map = {a:"flex", b:"grid"}; <div className={map[active ? "a" : "b"]}/>',

    'import { hash } from "utils"; hash(h, value); hash({className: dynamic}, h)',
    'import lookup from "utils"; lookup(h, data)',
    "const View = props => { const classes = props?.className; return <div className={classes}/> }",
    "declare const className: string; <div className={className}/>",
    '<div className={("p-" as const) + size}/>',
    'const variant = {sm: "p-1", lg: "p-4"}; h.div.class(variant[size])',
    'import * as util from "utils"; <div className={util.cn("flex", className)}/>',

    '<div {...props} title={getStyles()} className="bg-action"/>',
    "const h = service; h.div.class(getStyles()); h.div.attrs({...props})",
    'import { Toggle } from "effect/ui/kit"; function f(Toggle) { Toggle(h, props).class(getStyles()) }',
    "const classes = getStyles(); const props = { class: classes }; run(props); const rowStyles = { width: size }",
    'const Box = ({className, ...rest}) => <div {...rest} className={cn("flex", className)}/>',
    'const Box = ({className: extra = ""}) => <div className={extra}/>',
    "const Box = (props) => { const {className: extra} = props; return <div className={extra}/> }",
    'const Box = props => <div className={props?.className ?? ""}/>',
    "const Box = ({outerClassName}) => <div className={outerClassName}/>",
    "<div className={`block ${className}`}/>",
    '<div className={enabled ? "flex" : null} wrapperClassName={active && "hidden"}/>',
    'const base: string = "grid"; const tones = { loud: base, soft: "flex" } as const; <div className={tones[tone]}/>',
    'const map = { gap: "gap-2", unknown: getStyles() } satisfies Record<string, string>; <div className={map.gap}/>',
    'const css = ["flex", active ? "text-sm" : "text-lg"]; <div className={css.join(" ")}/>',
    'import { clsx as cx } from "clsx"; <div className={cx("flex", {hidden: active, ["p-2"]: fn()}, [ok && "grow"])}/>',
    'import * as tw from "tailwind-merge"; <div className={tw.twMerge("p-2", className)}/>',
    'import {cn as join} from "./utils"; <div className={join("gap-2", condition && "flex")}/>',
    `${variants}const sizes = {sm:"p-1", lg:"p-4"}; const button = variant("rounded", { variants: {size: sizes} }); <Button className={button({size: props.size, className})}/>`,
    'import * as v from "tailwind-variants"; const button = v.tv({base:"flex",variants:{tone:{dark:"text-white"}}}); <Button className={button({tone})}/>',
    "<div className={`bg-${tone}-500`}/>",
    '<div className={"p-" + size}/>',
    "declare const cn: (x: string) => string; <span className={cn(`text-${size}`)}/>",
    'const props = { className: getStyles() }; <Button {...props} className="flex"/>',
    'const props = active ? {className:"flex"} : {id: name}; <Button {...props} {...(on && {className: "block"})}/>',
    'h.button.attrs(props).class("flex", active && "block").attr("title", value)',
    `${kit}Switch(h, {props: {pressed}}).class("p-" + n)`,
    {
      code: `${alias}const Submit = Save; <Submit {...props} className={getStyles()}/>`,
      options: [{ components: [{ ...component, strict: true }] }],
    },
    {
      code: 'import * as UI from "@ui"; UI.Action(h, props).class(getStyles())',
      options: [{ components: [{ ...component, strict: false }] }],
    },
    {
      code: `${alias}<Save className={getStyles()}/>`,
      options: [{ components: [{ ...component, allowRestyling: false }] }],
    },
    {
      code: 'import {recipe as styles} from "./ui"; const View = ({extra}) => <Box {...props} className={cn(styles(data), extra)}/>',
      options: exceptions,
    },
  ],
  invalid: [
    {
      code: `${alias}Save(h,state,props)`,
      options: [{ components: [component] }],
      settings: { effectOptionsIndex: { "@ui": { Action: 2 } } },
      errors: [spread],
    },
    {
      code: 'import {cva as define} from "cva"; const button = define({base:getStyles()}); <button className={button()}/>',
      errors: [opaque],
    },
    {
      code: '<div className={(isText ? "flex " : "grid ") + unknown}/>',
      errors: [opaque],
    },

    { code: 'h.el("button").class(getStyles())', errors: [opaque] },
    {
      code: "const Box = ({className = getStyles()}) => <div className={className}/>",
      errors: [opaque],
    },
    {
      code: "let className; className = getStyles(); <div className={className}/>",
      errors: [opaque],
    },
    {
      code: 'import {cn} from "utils"; function Box(cn) { return <div className={cn("flex")}/> }',
      errors: [opaque],
    },
    {
      code: 'const styles = cn("flex", ...unknown); <div className={styles}/>',
      errors: [opaque],
    },
    {
      code: 'import { tv } from "tailwind-variants"; const styles = tv({base: getStyles()}); <div className={styles()}/>',
      errors: [opaque],
    },
    {
      code: 'import { tv } from "tailwind-variants"; const styles = tv({compoundVariants:[{tone:"red",className:unknown}]}); <div className={styles()}/>',
      errors: [opaque],
    },

    {
      code: "<div className={getStyles()}/>",
      errors: [{ ...opaque, column: 5, data: { prop: "className" } }],
    },
    {
      code: "<Box class={unknown} iconClassName={styles.icon}/>",
      errors: [opaque, opaque],
    },
    {
      code: "const className = getStyles(); <div className={className}/>",
      errors: [opaque],
    },
    {
      code: "const props = getProps(); <div className={props.className}/>",
      errors: [opaque],
    },
    {
      code: "const {className} = getStyles(); <div className={className}/>",
      errors: [opaque],
    },
    {
      code: "const View = (value: string) => <div className={value}/>",
      errors: [opaque],
    },
    {
      code: "const text: string = dynamic; <div className={text as string}/>",
      errors: [opaque],
    },
    {
      code: 'const options = {a:"flex", b: getStyles()}; <div className={options[key]}/>',
      errors: [opaque],
    },
    {
      code: "const styles = {base: other}; <div className={styles.base}/>",
      errors: [opaque],
    },
    {
      code: 'const styles = {base: "flex", ...unknown}; <div className={styles.base}/>',
      errors: [opaque],
    },
    {
      code: 'import styles from "./missing"; <div className={styles.base}/>',
      errors: [opaque],
    },
    { code: "<div className={`grid ${getStyles()}`}/>", errors: [opaque] },
    { code: '<div className={"p-2 " + source}/>', errors: [opaque] },
    {
      code: 'const values = ["flex", other]; <div className={values.join(" ")}/>',
      errors: [opaque],
    },
    {
      code: 'import { clsx as cx } from "clsx"; <div className={cx("flex", ok && getStyles())}/>',
      errors: [opaque],
    },
    {
      code: 'import cx from "clsx"; function f(cx) { return <div className={cx("flex")}/> }',
      errors: [opaque],
    },
    {
      code: "const styles = cn({[key]: active}); <div className={styles}/>",
      errors: [opaque],
    },
    {
      code: `${variants}const button = variant("base", {variants: {tone: {red: getStyles()}}}); <div className={button({tone})}/>`,
      errors: [opaque],
    },
    {
      code: `${variants}const button = variant("base"); <div className={button({tone, className:getStyles()})}/>`,
      errors: [opaque],
    },
    {
      code: "const a = b; const b = a; <div className={a}/>",
      errors: [opaque],
    },
    { code: "<Button {...props}/>", errors: [spread] },
    {
      code: "<UI.Button {...{...rest, className:getStyles()}}/>",
      errors: [spread, opaque],
    },
    { code: "<div {...{className: getStyles()}}/>", errors: [opaque] },
    {
      code: "const options = {className:getStyles()}; <><Box {...options}/><Box {...options}/></>",
      errors: [opaque],
    },
    {
      code: 'h.div.class(getStyles(), "grid").attr("class", unknown)',
      errors: [opaque, opaque],
    },
    {
      code: "h.div.attrs({className:getStyles()}).class(unknown)",
      errors: [opaque, opaque],
    },
    {
      code: `${kit}Switch(h, {...props, class: getStyles()}).class(other)`,
      errors: [spread, opaque, opaque],
    },
    {
      code: 'import * as kit from "effect/ui/kit"; kit.Toggle(props).attrs(extra)',
      errors: [spread, spread],
    },
    {
      code: `${alias}Save(h, props).class(getStyles())`,
      options: [{ components: [component] }],
      errors: [spread, opaque],
    },
    {
      code: `${alias}function f(Save) {return <Save {...props}/>}`,
      options: [{ components: [{ ...component, strict: false }] }],
      errors: [spread],
    },
    {
      code: 'import { recipe } from "./ui"; function f(recipe) { return <Box {...props} className={recipe()}/> }',
      options: exceptions,
      errors: [opaque],
    },
  ],
})
