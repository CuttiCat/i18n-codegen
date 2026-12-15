import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { KeyValidator, type Problem } from "#/index.ts"
import { createCodegen, type CommonCommandOptions, toCommonOptions } from "./common.ts"

/** Options for {@link check}. */
export type CheckCommandOptions = CommonCommandOptions &
  FullyUndefinable<{
    /** Treat `_one`, `_few` and other plural suffixes as forms of one key. Defaults to `false`. */
    pluralSuffixes: boolean
  }>

/**
 * Checks the generated files and the messages of a directory.
 *
 * @param messages - Directory with one subdirectory per locale.
 * @param options - The module and how to compare the keys.
 * @returns All problems; empty when everything is fine.
 * @throws {RangeError} With `pluralSuffixes`, when a locale has no plural rules in `Intl`.
 */
export async function check(
  messages: string,
  { pluralSuffixes = false, ...options }: DeepReadonly<CheckCommandOptions, AbortSignal>
): Promise<Problem[]> {
  const codegen = createCodegen(messages, [new KeyValidator({ pluralSuffixes })])
  return codegen.check(toCommonOptions(options))
}
