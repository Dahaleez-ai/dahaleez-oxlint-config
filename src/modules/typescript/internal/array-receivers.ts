import type { Context, ESTree, Visitor } from "@oxlint/plugins"

import { memberName, unwrapChain } from "../../../lib/ast.ts"
import { effectRef } from "../../../lib/effect-imports.ts"
import type { TsrsFile, TsrsType } from "../../../lib/tsrs.ts"
import { hasFlag, typedVerdicts, unionParts } from "./typed.ts"

export interface ArrayCandidate {
  /** The value the method is called on, or `undefined` when the call is an Effect `Array` helper that takes no receiver. */
  readonly receiver: ESTree.Node | undefined
  readonly report: () => void
}

const constrainedTypes = (
  file: TsrsFile,
  types: ReadonlyArray<TsrsType | undefined>
): ReadonlyArray<TsrsType | undefined> => {
  const parameters = types.filter(
    (type): type is TsrsType =>
      type !== undefined && hasFlag(type, file.flags.TypeParameter)
  )
  if (parameters.length === 0) {
    return types
  }
  const constraints = file.batch(
    parameters.map((type) => file.checker.getBaseConstraintOfType.gen(type))
  )
  const byParameter = new Map(
    parameters.map((type, i) => [type, constraints[i]])
  )
  return types.map((type) =>
    type === undefined ? undefined : (byParameter.get(type) ?? type)
  )
}

const areArrays = (
  file: TsrsFile,
  candidates: ReadonlyArray<ArrayCandidate>
): ReadonlyArray<boolean | undefined> => {
  const receivers = candidates.flatMap(({ receiver }) =>
    receiver === undefined ? [] : [receiver]
  )
  const parts = unionParts(
    file,
    constrainedTypes(file, file.typesOf(receivers))
  ).map((members) =>
    members?.filter(
      (member) =>
        !hasFlag(
          member,
          file.flags.Null | file.flags.Undefined | file.flags.Void
        )
    )
  )
  const flat: Array<TsrsType> = parts.flatMap((members) => members ?? [])
  const checks = file.batch(
    flat.map((type) => file.checker.isArrayType.gen(type))
  )
  const answers = flat.map(
    (type, index) => type.isTupleType() || checks[index] === true
  )
  let next = 0
  const verdicts = parts.map((members) => {
    if (members === undefined) {
      return undefined
    }
    const slice = answers.slice(next, next + members.length)
    next += members.length
    return slice.length > 0 && slice.every(Boolean)
  })
  let receiverIndex = 0
  return candidates.map(({ receiver }) => {
    if (receiver === undefined) {
      return true
    }
    const verdict = verdicts[receiverIndex]
    receiverIndex += 1
    return verdict
  })
}

/**
 * Reports every candidate whose receiver tsrs types as an array, so `Map#forEach`
 * and a custom `sort` stay quiet. Without types, or where a receiver has no
 * type, it reports by the method name alone. Call it from `Program:exit`.
 */
export const reportArrayCandidates = (
  context: Context,
  candidates: ReadonlyArray<ArrayCandidate>
): void => {
  const verdicts = typedVerdicts(context, candidates, areArrays)
  for (const [index, candidate] of candidates.entries()) {
    if (verdicts?.[index] !== false) {
      candidate.report()
    }
  }
}

export const arrayMutationVisitor = (
  context: Context,
  method: "sort" | "reverse",
  messageId: string
): Visitor => {
  const candidates: Array<ArrayCandidate> = []
  return {
    before() {
      candidates.length = 0
      return context.sourceCode.text.includes(method)
    },
    CallExpression(node) {
      const callee = unwrapChain(node.callee)
      if (
        callee.type !== "MemberExpression" ||
        memberName(callee) !== method ||
        effectRef(context, callee) !== undefined
      ) {
        return
      }
      candidates.push({
        receiver: callee.object,
        report: () => {
          context.report({ node: callee.property, messageId })
        },
      })
    },
    "Program:exit"() {
      reportArrayCandidates(context, candidates)
    },
  }
}
