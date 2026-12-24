import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import type { ResolvedConfig } from "../config/index.ts"
import { type CommandOptions, createCodegen, toCodegenOptions } from "./common.ts"

/** Options for {@link generate}. */
export type GenerateCommandOptions = CommandOptions &
  FullyUndefinable<{
    /** Write every file, the up-to-date ones too. Defaults to `false`. */
    force: boolean
  }>

/**
 * Generates the module from a directory of messages.
 *
 * @param config - The module.
 * @param options - How to run the command.
 * @returns Paths of the written files; empty when every file is up to date.
 * @throws {CodegenError} When the module cannot be generated; holds every problem.
 */
export async function generate(
  config: DeepReadonly<ResolvedConfig>,
  { force = false, signal }: Readonly<GenerateCommandOptions> = {}
): Promise<string[]> {
  return createCodegen(config.messages).generate({ ...toCodegenOptions(config), force, signal })
}
