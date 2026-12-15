import { defineRule } from "@oxlint/plugins"
import type { Context, ESTree, Rule } from "@oxlint/plugins"

import {
  memberName,
  propertiesNamed,
  returnedExpression,
  staticString,
  unwrapChain,
} from "../../../lib/ast.ts"
import { functionOf } from "../../../lib/scope.ts"
import { enabled, flag } from "../internal/a11y-visibility.ts"
import { nativeTag } from "../internal/composition-view.ts"
import { childValue, propText } from "../internal/composition.ts"
import { forElements } from "../internal/elements.ts"
import type { UiElement } from "../internal/elements.ts"

const eventMethod = (
  statement: ESTree.Node,
  eventName: string
): string | undefined => {
  let expression: ESTree.Node | null = statement
  if (statement.type === "ExpressionStatement") {
    expression = statement.expression
  } else if (statement.type === "ReturnStatement") {
    expression = statement.argument
  }
  if (expression === null) {
    return undefined
  }
  const call = unwrapChain(expression)
  if (
    call.type !== "CallExpression" ||
    call.arguments.length !== 0 ||
    call.callee.type !== "MemberExpression" ||
    call.callee.object.type !== "Identifier" ||
    call.callee.object.name !== eventName
  ) {
    return undefined
  }
  return memberName(call.callee)
}

const onlyCancels = (context: Context, node: ESTree.Node): boolean => {
  const handler = functionOf(context, node)
  const event = handler?.params[0]
  const block = handler?.generator === true ? undefined : handler?.body
  if (block === undefined || block === null || event?.type !== "Identifier") {
    return false
  }
  const body = block.type === "BlockStatement" ? block.body : [block]
  let prevented = false
  for (const statement of body) {
    const method = eventMethod(statement, event.name)
    if (method === "preventDefault") {
      prevented = true
    } else if (method !== "stopPropagation") {
      return false
    }
    if (statement.type === "ReturnStatement") {
      break
    }
  }
  return prevented
}

const cancelsMessage = (
  context: Context,
  handler: ESTree.Node | undefined,
  options: ESTree.Node | undefined
): ESTree.Node | undefined => {
  if (handler === undefined || options === undefined) {
    return undefined
  }
  const config = childValue(context, options)
  if (
    config.type !== "ObjectExpression" ||
    config.properties.some((part) => part.type !== "Property" || part.computed)
  ) {
    return undefined
  }
  const option = propertiesNamed(config, "preventDefault").at(-1)
  const value =
    option === undefined ? undefined : childValue(context, option.value)
  const fn = functionOf(context, handler)
  const message = fn === undefined ? handler : returnedExpression(fn)
  if (
    value?.type === "Literal" &&
    value.value === true &&
    message !== undefined &&
    staticString(childValue(context, message)) !== undefined
  ) {
    return option?.value
  }
  return undefined
}

/** Effect cancels paste only if a message is returned. A payload-aware handler may implement custom insertion. */
const effectBlock = (
  context: Context,
  element: UiElement
): ESTree.Node | undefined => {
  let call = element.node
  while (
    call.type === "CallExpression" &&
    call.callee.type === "MemberExpression"
  ) {
    const [event, handler, options] = call.arguments
    if (memberName(call.callee) === "on" && event !== undefined) {
      const key = staticString(childValue(context, event))
      if (key === undefined) {
        return undefined
      }
      if (key === "paste") {
        return cancelsMessage(context, handler, options)
      }
    }
    call = call.callee.object
  }
  return undefined
}

const editable = (context: Context, element: UiElement): boolean => {
  if (element.tag !== "input" && element.tag !== "textarea") {
    return false
  }
  if (
    element.tag === "input" &&
    element.props.has("type") &&
    !/^(?:text|number|email|password|tel|url|search)$/iu.test(
      propText(context, element, "type") ?? ""
    )
  ) {
    return false
  }
  return (
    enabled(context, element) &&
    flag(context, element, "readOnly") === false &&
    flag(context, element, "readonly") === false
  )
}

export const noPasteBlock: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Allow pasting into editable fields unless the handler processes the pasted content.",
    },
    schema: [],
    messages: {
      paste:
        "Allow paste so people can use the clipboard and password managers.",
    },
  },
  createOnce(context) {
    return forElements(context, (element) => {
      if (
        !nativeTag(element) ||
        element.opaque ||
        !editable(context, element)
      ) {
        return
      }
      const handler =
        element.props.get("onPaste") ?? element.props.get("onPasteCapture")
      const node = handler ?? effectBlock(context, element)
      if (
        node !== undefined &&
        (handler === undefined || onlyCancels(context, node))
      ) {
        context.report({ node, messageId: "paste" })
      }
    })
  },
})
