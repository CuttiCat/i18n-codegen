import type { DeepReadonly } from "@cutticat/types"
import { KeyValidator, type Problem } from "#/index.ts"
import type { ResolvedConfig } from "../config/index.ts"
import { type CommandOptions, createCodegen, toCodegenOptions } from "./common.ts"

/**
 * Checks the generated files and the messages of a directory.
 *
 * @param config - The module and how to compare the keys.
 * @param options - How to run the command.
 * @returns All problems; empty when everything is fine.
 * @throws {RangeError} With `pluralSuffixes`, when a locale has no plural rules in `Intl`.
 */
export async function check(
  { pluralSuffixes = false, ...config }: DeepReadonly<ResolvedConfig>,
  { signal }: Readonly<CommandOptions> = {}
): Promise<Problem[]> {
  const codegen = createCodegen(config.messages, [new KeyValidator({ pluralSuffixes })])
  return codegen.check({ ...toCodegenOptions(config), signal })
}
