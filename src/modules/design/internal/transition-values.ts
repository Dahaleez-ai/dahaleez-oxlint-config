import type { Context, ESTree, VisitorWithHooks } from "@oxlint/plugins"

import {
  classTexts,
  classVisitor,
  mayImportClasses,
} from "../../tailwind/internal/class-values.ts"
import type { ClassText } from "../../tailwind/internal/class-values.ts"
import { CLASS_ATTRIBUTE } from "../../tailwind/internal/classes.ts"
import { forPresentation } from "./presentation.ts"

/** Keep the complete string so an accidental space in a bracketed list is still visible. */
export const transitionValues = (
  context: Context,
  check: (part: ClassText) => void,
  style?: (value: ESTree.Node) => void
): VisitorWithHooks => {
  const seen = new Set<ESTree.Node>()
  const collect = (parts: ReadonlyArray<ClassText>): void => {
    for (const part of parts) {
      if (!seen.has(part.node)) {
        seen.add(part.node)
        check(part)
      }
    }
  }
  const declarations = classVisitor(context, collect)
  const props = forPresentation(context, (_tag, name, value) => {
    if (CLASS_ATTRIBUTE.test(name)) {
      collect(classTexts(context, [value], "declaration"))
    } else if (name === "style" && !seen.has(value)) {
      seen.add(value)
      style?.(value)
    }
  })
  return {
    ...props,
    VariableDeclarator(node) {
      declarations.VariableDeclarator?.(node)
    },
    before() {
      seen.clear()
      return (
        /transition|will-change/u.test(context.sourceCode.text) ||
        mayImportClasses(context)
      )
    },
  }
}

/** Underscores encode spaces in arbitrary values. Leave functions and escapes to the CSS parser. */
export const propertyList = (
  base: string
): ReadonlyArray<string> | undefined => {
  const value =
    /^(?:(?:transition|will-change)-\[|\[(?:transition-property|will-change):)([\w,\s-]*)\]$/u.exec(
      base
    )?.[1]
  return value
    ?.replaceAll("_", " ")
    .split(",")
    .map((part) => part.trim().toLowerCase())
}
