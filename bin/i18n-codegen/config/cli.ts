import type { Option } from "commander"
import { toOptions } from "@cutticat/zod-commander-options"
import { CliConfigSchema } from "./schemas/index.ts"

/**
 * Creates the options both commands take. None is required: the value may come from the file.
 *
 * @returns Options for `command.addOption()`.
 */
export function createOptions(): Option[] {
  return toOptions(CliConfigSchema)
}
