import type { Context, ESTree, Visitor } from "@oxlint/plugins"

import { memberName, unwrapChain } from "../../../lib/ast.ts"
import { effectRef } from "../../../lib/effect-imports.ts"
import type { TsrsFile, TsrsType } from "../../../lib/tsrs.ts"
import { hasFlag, typedVerdicts, unionParts } from "./typed.ts"

export interface ArrayCandidate {
  /** The value the method is called on, or `undefined` when the call is an Effect `Array` helper that takes no receiver. */
  readonly receiver: ESTree.Node | undefined
  readonly requireType?: boolean
  readonly report: () => void
}

type Members = ReadonlyArray<TsrsType> | undefined

/** Resolve constraints after splitting optional and union receivers. A constraint can itself be a union. */
const receiverParts = (
  file: TsrsFile,
  receivers: ReadonlyArray<ESTree.Node>
): ReadonlyArray<Members> => {
  const parts = unionParts(file, file.typesOf(receivers))
  const parameters = [
    ...new Set(
      parts.flatMap(
        (members) =>
          members?.filter((type) => hasFlag(type, file.flags.TypeParameter)) ??
          []
      )
    ),
  ]
  if (parameters.length === 0) {
    return parts
  }
  const constraints = unionParts(
    file,
    file.batch(
      parameters.map((type) => file.checker.getBaseConstraintOfType.gen(type))
    )
  )
  const byParameter = new Map(
    parameters.map((type, i) => [type, constraints[i]])
  )
  return parts.map((members) =>
    members?.flatMap((type) => byParameter.get(type) ?? [type])
  )
}

/** A brand intersects an array with a marker. Only one constituent needs to be an array. */
const arrayTypes = (
  file: TsrsFile,
  parts: ReadonlyArray<Members>
): ReadonlySet<TsrsType> => {
  const types = [...new Set(parts.flatMap((members) => members ?? []))]
  const intersections = types.filter((type) => type.isIntersectionType())
  const members = file.batch(intersections.map((type) => type.getTypes.gen()))
  const all = [
    ...new Set([...types, ...members.flatMap((group) => group ?? [])]),
  ]
  const checks = file.batch(
    all.map((type) => file.checker.isArrayType.gen(type))
  )
  const arrays = new Set(
    all.filter((type, i) => type.isTupleType() || checks[i] === true)
  )
  for (const [index, type] of intersections.entries()) {
    if (members[index]?.some((member) => arrays.has(member)) === true) {
      arrays.add(type)
    }
  }
  return arrays
}

const areArrays = (
  file: TsrsFile,
  candidates: ReadonlyArray<ArrayCandidate>
): ReadonlyArray<boolean | undefined> => {
  const receivers = candidates.flatMap(({ receiver }) =>
    receiver === undefined ? [] : [receiver]
  )
  const parts = receiverParts(file, receivers).map((members) =>
    members?.filter(
      (member) =>
        !hasFlag(
          member,
          file.flags.Null | file.flags.Undefined | file.flags.Void
        )
    )
  )
  const arrays = arrayTypes(file, parts)
  const verdicts = parts.map((members) =>
    members === undefined
      ? undefined
      : members.length > 0 && members.every((member) => arrays.has(member))
  )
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
 * type, it reports by name unless the candidate requires a type.
 * Call it from `Program:exit`.
 */
export const reportArrayCandidates = (
  context: Context,
  candidates: ReadonlyArray<ArrayCandidate>
): void => {
  const verdicts = typedVerdicts(context, candidates, areArrays)
  for (const [index, candidate] of candidates.entries()) {
    if (verdicts?.[index] ?? candidate.requireType !== true) {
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
