import { omitUndefined } from "@cutticat/objects"
import { capitalize, uncapitalize } from "@cutticat/text"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import {
  type CheckOptions,
  Codegen,
  FileSearcher,
  type ModuleNames,
  type Validator,
} from "#/index.ts"
import type { ResolvedConfig } from "../config/index.ts"

/** Options both commands take besides the config. */
export type CommandOptions = FullyUndefinable<{
  /** Aborts the command. */
  signal: AbortSignal
}>

/**
 * Creates a generator that reads the messages from a directory.
 *
 * @param messages - Directory with one subdirectory per locale.
 * @param validators - Checks for `check`; the default ones when omitted.
 * @returns A generator over the directory.
 */
export function createCodegen(messages: string, validators?: readonly Validator[]): Codegen {
  return new Codegen({ searcher: new FileSearcher({ dir: messages }), validators })
}

/**
 * Converts the config to the options of {@link Codegen}.
 *
 * @param config - Config of the command.
 * @returns Options for `generate` and `check`.
 */
export function toCodegenOptions({
  locales,
  source,
  default: defaultLocale,
  out,
  singleFile,
  prefix = "",
  ...exactNames
}: DeepReadonly<ResolvedConfig>): CheckOptions {
  const files =
    singleFile == null
      ? undefined
      : Object.fromEntries(Object.keys(Codegen.defaultFiles).map(key => [key, singleFile]))

  const capitalizedPrefix = capitalize(prefix)
  // Exact names win; the others get the prefix, and without one they are the default names
  const names: ModuleNames = {
    locales: exactNames.localesName ?? uncapitalize(`${prefix}Locales`),
    defaultLocale: exactNames.defaultLocaleName ?? uncapitalize(`${prefix}DefaultLocale`),
    namespaces: exactNames.namespacesName ?? uncapitalize(`${prefix}Namespaces`),
    localeType: exactNames.localeTypeName ?? `${capitalizedPrefix}Locale`,
    namespaceType: exactNames.namespaceTypeName ?? `${capitalizedPrefix}Namespace`,
    messagesType: exactNames.messagesTypeName ?? `${capitalizedPrefix}Messages`,
    // After the verb: `loadAdminMessages`
    loadMessages: exactNames.loadMessagesName ?? `load${capitalizedPrefix}Messages`,
  }

  return omitUndefined({
    locales: [...locales],
    sourceLocale: source,
    defaultLocale,
    outDir: out,
    files,
    names,
  })
}
