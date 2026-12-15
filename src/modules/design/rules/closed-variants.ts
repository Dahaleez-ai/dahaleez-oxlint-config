import { resolve } from "node:path"

import { defineRule } from "@oxlint/plugins"
import type {
  Context,
  ESTree,
  Rule,
  RuleOptionsSchema,
  VisitorWithHooks,
} from "@oxlint/plugins"

import { isFunctionNode, keyName } from "../../../lib/ast.ts"
import type { FunctionNode } from "../../../lib/ast.ts"
import { isPlainObject } from "../../../lib/decode.ts"
import { variableOf } from "../../../lib/scope.ts"
import { collectFileTypes, typeBindingAt } from "../../../lib/type-syntax.ts"
import { componentSchema } from "../internal/components.ts"
import type { ComponentContract } from "../internal/components.ts"
import { interactionContracts } from "../internal/interaction.ts"

export const exportSchema: RuleOptionsSchema = [
  {
    type: "object",
    additionalProperties: false,
    properties: {
      components: { type: "array", items: componentSchema },
      componentEntries: {
        type: "object",
        additionalProperties: { type: "string", minLength: 1 },
      },
    },
  },
]

const fileContracts = (context: Context): ReadonlyArray<ComponentContract> => {
  const [options] = context.options
  const entries =
    isPlainObject(options) && "componentEntries" in options
      ? options["componentEntries"]
      : undefined
  if (!isPlainObject(entries)) {
    return []
  }
  const file = resolve(context.cwd, context.filename)
  const modules = new Set(
    Object.entries(entries).flatMap(([name, path]: [string, unknown]) =>
      typeof path === "string" && resolve(context.cwd, path) === file
        ? [name]
        : []
    )
  )
  return modules.size === 0
    ? []
    : interactionContracts(context).filter(({ from }) => modules.has(from))
}

const signatures = (
  context: Context,
  type: ESTree.TSType | undefined
): ReadonlyArray<ESTree.TSSignature> => {
  if (type?.type === "TSTypeLiteral") {
    return type.members
  }
  if (type?.type !== "TSTypeReference" || type.typeName.type !== "Identifier") {
    return []
  }
  const binding = typeBindingAt(
    collectFileTypes(context.sourceCode.ast),
    type,
    type.typeName.name
  )
  if (binding.kind === "interface" && binding.nodes.length === 1) {
    return binding.nodes[0]?.body.body ?? []
  }
  if (
    binding.kind === "alias" &&
    binding.node.typeAnnotation.type === "TSTypeLiteral"
  ) {
    return binding.node.typeAnnotation.members
  }
  return []
}

export interface ComponentExport {
  readonly contract: ComponentContract
  readonly fn: FunctionNode
  readonly props: ESTree.BindingIdentifier | ESTree.ObjectPattern
  readonly members: ReadonlyArray<ESTree.TSSignature>
}

/** Check only direct implementations in the registered entry. Re-exports and wrappers can change the public props. */
export const forContractedExports = (
  context: Context,
  check: (component: ComponentExport) => void
): VisitorWithHooks => {
  let contracts: ReadonlyArray<ComponentContract> = []
  const inspect = (name: string, fn: ESTree.Node | null): void => {
    const contract = contracts.find((item) => item.name === name)
    if (
      contract === undefined ||
      !isFunctionNode(fn) ||
      fn.body === null ||
      (fn.type === "FunctionDeclaration" &&
        fn.id !== null &&
        (variableOf(context, fn.id)?.defs.length ?? 0) > 1)
    ) {
      return
    }
    const [first, second] = fn.params
    const props =
      first?.type === "Identifier" && first.name === "h" && second !== undefined
        ? second
        : first
    if (props?.type === "Identifier" || props?.type === "ObjectPattern") {
      check({
        contract,
        fn,
        props,
        members: signatures(context, props.typeAnnotation?.typeAnnotation),
      })
    }
  }
  return {
    before() {
      contracts = fileContracts(context)
      return contracts.length > 0
    },
    ExportDefaultDeclaration(node) {
      if (node.parent.type === "Program") {
        inspect("default", node.declaration)
      }
    },
    ExportNamedDeclaration(node) {
      const decl = node.declaration
      if (node.parent.type !== "Program" || decl === null) {
        return
      }
      if (decl.type === "FunctionDeclaration" && decl.id !== null) {
        inspect(decl.id.name, decl)
      } else if (decl.type === "VariableDeclaration" && decl.kind === "const") {
        for (const { id, init } of decl.declarations) {
          if (id.type === "Identifier" && id.typeAnnotation === null) {
            inspect(id.name, init)
          }
        }
      }
    },
  }
}

const openString = (type: ESTree.TSType): boolean =>
  type.type === "TSStringKeyword" ||
  (type.type === "TSUnionType" &&
    type.types.some((part) => openString(part))) ||
  (type.type === "TSParenthesizedType" && openString(type.typeAnnotation))

export const closedVariants: Rule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Keep registered components' variant prop types within their configured choices.",
    },
    schema: exportSchema,
    messages: {
      open: "Restrict `{{prop}}` on `{{name}}` to its configured choices ({{choices}}) instead of accepting every string.",
    },
  },
  createOnce(context) {
    return forContractedExports(context, ({ contract, members }) => {
      for (const member of members) {
        if (
          member.type !== "TSPropertySignature" ||
          member.typeAnnotation === null
        ) {
          continue
        }
        const prop = keyName(member.key, member.computed)
        const choices =
          prop === undefined ? undefined : contract.variants?.[prop]
        if (
          prop !== undefined &&
          Array.isArray(choices) &&
          openString(member.typeAnnotation.typeAnnotation)
        ) {
          context.report({
            node: member.typeAnnotation.typeAnnotation,
            messageId: "open",
            data: { prop, name: contract.name, choices: choices.join(", ") },
          })
        }
      }
    })
  },
})
