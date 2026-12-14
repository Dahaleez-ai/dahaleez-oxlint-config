import { execFileSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { isDeepStrictEqual } from "node:util"

import { isPlainObject } from "./decode.ts"

const git = (cwd: string, args: ReadonlyArray<string>): string =>
  execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 4 * 1024 * 1024,
    timeout: 10_000,
    stdio: ["ignore", "pipe", "pipe"],
  })

const packageSettings = (text: string) => {
  const data: unknown = JSON.parse(text)
  if (!isPlainObject(data)) {
    throw new TypeError("Expected a package manifest.")
  }
  const scripts =
    "scripts" in data && isPlainObject(data.scripts) ? data.scripts : {}
  const lint = Object.fromEntries(
    Object.entries(scripts).filter(
      ([name, command]: [string, unknown]) =>
        /^(?:pre|post)?(?:lint|check)(?:$|:)/u.test(name) ||
        (typeof command === "string" && /\boxlint\b/u.test(command))
    )
  )
  return {
    lint,
    policy: "dahaleez" in data ? data.dahaleez : undefined,
    oxlint: "oxlint" in data ? data.oxlint : undefined,
  }
}

const protectedPath =
  /(?:^|\/)(?:oxlint\.config\.[cm]?[jt]s|\.oxlintrc(?:\.jsonc?)?|\.oxlintignore|\.gitignore)$/u

/** The trusted base revision comes from CI, outside the project's editable config. */
export const checkLintBaseline = (
  cwd: string,
  base: string | undefined
): void => {
  if (base === undefined) {
    return
  }
  if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/iu.test(base)) {
    throw new TypeError(
      "DAHALEEZ_LINT_BASE must be a full, locally available Git commit SHA."
    )
  }
  const root = git(cwd, ["rev-parse", "--show-toplevel"]).trimEnd()
  const changed = git(root, [
    "diff",
    "--no-ext-diff",
    "--no-textconv",
    "--no-renames",
    "--name-only",
    "-z",
    `${base}^{commit}`,
    "--",
  ])
  const affected = changed.split("\0").filter((file) => {
    if (protectedPath.test(file)) {
      return true
    }
    if (!/(?:^|\/)package\.json$/u.test(file)) {
      return false
    }
    const path = join(root, file)
    const previous = git(root, [
      "ls-tree",
      "-z",
      base,
      "--",
      `:(literal)${file}`,
    ])
    const before =
      previous === "" ? "{}" : git(root, ["show", `${base}:${file}`])
    const after = existsSync(path) ? readFileSync(path, "utf8") : "{}"
    return !isDeepStrictEqual(packageSettings(before), packageSettings(after))
  })
  if (affected.length) {
    throw new Error(
      `Lint policy changed in ${affected.join(", ")}. Restore the baseline or have the policy changes reviewed separately.`
    )
  }
}
