import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { createCodegen, type CommonCommandOptions, toCommonOptions } from "./common.ts"

/** Options for {@link generate}. */
export type GenerateCommandOptions = CommonCommandOptions &
  FullyUndefinable<{
    /** Write every file, the up-to-date ones too. Defaults to `false`. */
    force: boolean
  }>

/**
 * Generates the module from a directory of messages.
 *
 * @param messages - Directory with one subdirectory per locale.
 * @param options - The module and how to write it.
 * @returns Paths of the written files; empty when every file is up to date.
 * @throws {CodegenError} When the module cannot be generated; holds every problem.
 */
export async function generate(
  messages: string,
  { force = false, ...options }: DeepReadonly<GenerateCommandOptions, AbortSignal>
): Promise<string[]> {
  return createCodegen(messages).generate({ ...toCommonOptions(options), force })
}
