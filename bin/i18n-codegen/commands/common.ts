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

/** Options both commands take: what the module is and where its messages are. */
export type CommonCommandOptions = {
  /** Locales in output order. */
  locales: string[]
  /** Locale the types and the other locales are based on. */
  source: string
  /** Directory of the generated files. */
  out: string
} & FullyUndefinable<{
  /** Locale the application falls back to. Without it the module has no such constant. */
  default: string
  /** Name of the only file with every export. By default the exports go to three files. */
  singleFile: string
  /** Word to put into every name: `admin` gives `adminLocales` and `AdminLocale`. */
  prefix: string
  /** Exact name of `locales`. This one and the rest below win over `prefix`. */
  localesName: string
  /** Exact name of `defaultLocale`. */
  defaultLocaleName: string
  /** Exact name of `namespaces`. */
  namespacesName: string
  /** Exact name of `Locale`. */
  localeTypeName: string
  /** Exact name of `Namespace`. */
  namespaceTypeName: string
  /** Exact name of `Messages`. */
  messagesTypeName: string
  /** Exact name of `loadMessages`. */
  loadMessagesName: string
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
 * Converts the options of a command to the options of {@link Codegen}.
 *
 * @param options - Options of the command.
 * @returns Options for `generate` and `check`.
 */
export function toCommonOptions({
  locales,
  source,
  default: defaultLocale,
  out,
  singleFile,
  prefix = "",
  signal,
  ...exactNames
}: DeepReadonly<CommonCommandOptions, AbortSignal>): CheckOptions {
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
    signal,
  })
}
