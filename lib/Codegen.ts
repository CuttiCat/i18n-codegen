import path from "node:path"
import { omitUndefined } from "@cutticat/objects"
import { isTsTypeIdentifier } from "@cutticat/text"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { CodegenError } from "./errors/index.ts"
import { type Linker, TypeScriptLinker } from "./linking/index.ts"
import { JsonParser, type Parser } from "./parsing/index.ts"
import { type Renderer, TypeScriptRenderer } from "./rendering/index.ts"
import type { Searcher } from "./searching/index.ts"
import {
  compareCatalogIds,
  findLocaleProblems,
  findNamespaceProblems,
  parseCatalogs,
} from "./utils/index.ts"
import { KeyValidator, type Validator } from "./validation/index.ts"
import { FileWriter, type Writer } from "./writing/index.ts"
import type { Catalog, Declaration, FileLayout, GeneratedFile, Problem } from "./types.ts"

/** Options for {@link Codegen}: how every stage works. */
export type CodegenOptions = {
  /** Finds the messages. */
  searcher: Searcher
} & FullyUndefinable<{
  /** Parses the found messages. Defaults to {@link JsonParser}. */
  parser: Parser
  /** Checks for {@link Codegen.check}. Replaces the default list, {@link KeyValidator}. */
  validators: Validator[]
  /** Renders the code. Defaults to {@link TypeScriptRenderer}. */
  renderer: Renderer
  /** Puts the code into files. Defaults to {@link TypeScriptLinker}. */
  linker: Linker
  /** Stores the files. Defaults to {@link FileWriter}. */
  writer: Writer
}>

/** Names of everything the generated module exports. */
export type ModuleNames = {
  /** Constant with the locales. */
  locales: string
  /** Constant with the default locale, when there is one. */
  defaultLocale: string
  /** Constant with the namespaces. */
  namespaces: string
  /** Type of a locale. */
  localeType: string
  /** Type of a namespace. */
  namespaceType: string
  /** Type of all messages of a locale. */
  messagesType: string
  /** Function that loads the messages. */
  loadMessages: string
}

/** File of every export of the generated module, relative to `outDir`: `server/loading.ts`. */
export type ModuleFiles = Record<keyof ModuleNames, string>

/** Options for {@link Codegen.check}; {@link Codegen.generate} takes them too. */
export type CheckOptions = {
  /** Locales in output order. They must match the found ones. */
  locales: string[]
  /** Locale the types and the other locales are based on. */
  sourceLocale: string
  /**
   * Directory of the generated files. A relative path resolves against the working directory of
   * the process when a command runs.
   */
  outDir: string
} & FullyUndefinable<{
  /**
   * Locale the application falls back to, one of `locales`. Without it the module has no such
   * constant.
   */
  defaultLocale: string
  /**
   * Files to change, relative to `outDir`. The rest come from {@link Codegen.defaultFiles}. A file
   * gets its exports in the order of {@link ModuleNames}.
   */
  files: FullyUndefinable<ModuleFiles>
  /** Names to change. The rest come from {@link Codegen.defaultNames}. */
  names: FullyUndefinable<ModuleNames>
  /** Aborts the command: every stage that does I/O gets it. */
  signal: AbortSignal
}>

/** Options for {@link Codegen.generate}. */
export type GenerateOptions = CheckOptions &
  FullyUndefinable<{
    /** Write every file, the up-to-date ones too. Defaults to `false`. */
    force: boolean
  }>

/** What both commands need to know before they diverge. */
type Plan = {
  /** Parsed messages of every found locale, sorted by {@link compareCatalogIds}. */
  catalogs: Catalog[]
  /** Complete files; empty when there are problems. */
  files: GeneratedFile[]
  /** Reasons why the module cannot be generated. */
  problems: Problem[]
}

/**
 * Runs the stages one after another: search, parsing, rendering, linking, writing.
 *
 * Before rendering it collects every problem that keeps the module from being generated: see
 * {@link findLocaleProblems}, {@link findNamespaceProblems} and {@link parseCatalogs}.
 *
 * @example
 * ```typescript
 * const codegen = new Codegen({ searcher: new FileSearcher({ dir: "./messages" }) })
 *
 * await codegen.generate({ locales: ["hy", "en"], sourceLocale: "hy", outDir: "./generated" })
 * ```
 */
export class Codegen {
  // Static

  /**
   * `locales`, `defaultLocale`, `namespaces`, `Locale`, `Namespace`, `Messages` and `loadMessages`.
   */
  static readonly defaultNames: Readonly<ModuleNames> = {
    locales: "locales",
    defaultLocale: "defaultLocale",
    namespaces: "namespaces",
    localeType: "Locale",
    namespaceType: "Namespace",
    messagesType: "Messages",
    loadMessages: "loadMessages",
  }

  /** Constants in `constants.ts`, types in `types.ts`, the loader in `loading.ts`. */
  static readonly defaultFiles: Readonly<ModuleFiles> = {
    locales: "constants.ts",
    defaultLocale: "constants.ts",
    namespaces: "constants.ts",
    localeType: "types.ts",
    namespaceType: "types.ts",
    messagesType: "types.ts",
    loadMessages: "loading.ts",
  }

  // Fields

  readonly #searcher: Searcher
  readonly #parser: Parser
  readonly #validators: readonly Validator[]
  readonly #renderer: Renderer
  readonly #linker: Linker
  readonly #writer: Writer

  // Constructor

  /**
   * Creates a generator.
   *
   * @param options - Stages to run.
   */
  constructor({
    searcher,
    parser = new JsonParser(),
    validators = [new KeyValidator()],
    renderer = new TypeScriptRenderer(),
    linker = new TypeScriptLinker(),
    writer = new FileWriter(),
  }: DeepReadonly<CodegenOptions, Searcher | Parser | Validator | Renderer | Linker | Writer>) {
    this.#searcher = searcher
    this.#parser = parser
    this.#validators = [...validators]
    this.#renderer = renderer
    this.#linker = linker
    this.#writer = writer
  }

  // Methods

  // - Public

  /**
   * Generates the module. Writes only the files that are missing or differ, so a dev server does
   * not rebuild for nothing, and nothing when there are problems. Mistakes inside translations,
   * such as a missing key, do not stop it: {@link Codegen.check} finds them.
   *
   * @param options - What to generate, and whether to write the up-to-date files too.
   * @returns Paths of the written files; empty when every file is up to date.
   * @throws {CodegenError} When the module cannot be generated; holds every problem.
   * @throws {RangeError} When a name in `names` cannot be declared, such as `my-locales` or
   *   `string`.
   * @throws {Error} When the search fails, or the linker rejects the files: two exports get the same
   *   name, a file is not `.ts` or `.mts`, or it cannot import a message file.
   * @throws {unknown} When `signal` aborts: its reason, a `DOMException` by default.
   */
  async generate({
    force = false,
    ...options
  }: DeepReadonly<GenerateOptions, AbortSignal>): Promise<string[]> {
    const { files, problems } = await this.#plan(options)
    if (problems.length > 0) throw CodegenError.fromProblems({ problems })

    const { signal } = options
    const outdated = new Set(force ? [] : await this.#writer.findOutdated(files, { signal }))
    const written = force ? files : files.filter(file => outdated.has(file.path))

    await this.#writer.write(written, { signal })
    return written.map(file => file.path)
  }

  /**
   * Checks that the generated files are up to date and runs the validators. Changes nothing.
   *
   * When the module cannot be generated, returns only the reasons: there is nothing to compare the
   * files with, and validators rely on complete catalogs.
   *
   * @param options - The same options the module was generated with.
   * @returns All problems; empty when everything is fine.
   * @throws {RangeError} When a name in `names` cannot be declared, or a validator rejects the
   *   options, such as a locale without plural rules for {@link KeyValidator} with
   *   `pluralSuffixes`.
   * @throws {Error} When the search fails, or the linker rejects the files, as for
   *   {@link Codegen.generate}.
   * @throws {unknown} When `signal` aborts: its reason, a `DOMException` by default.
   */
  async check(options: DeepReadonly<CheckOptions, AbortSignal>): Promise<Problem[]> {
    const { catalogs, files, problems } = await this.#plan(options)
    if (problems.length > 0) return problems

    const { sourceLocale, signal } = options
    const outdated = await this.#writer.findOutdated(files, { signal })
    const mistakes = await Promise.all(
      this.#validators.map(validator => validator.validate({ catalogs, sourceLocale, signal }))
    )

    return [
      ...outdated.map(file => ({ message: "out of date, generate it again", file })),
      ...mistakes.flat(),
    ]
  }

  // - Private

  async #plan(options: DeepReadonly<CheckOptions, AbortSignal>): Promise<Plan> {
    const { signal, names = {} } = options
    // A wrong option, not a problem of the messages: it is known before the search
    const invalidName = Object.values(names).find(name => name != null && !isTsTypeIdentifier(name))
    if (invalidName != null) {
      throw new RangeError(`"${invalidName}" cannot be the name of an export`)
    }

    const results = (await this.#searcher.search({ signal })).toSorted(compareCatalogIds)
    const { catalogs, problems: parsingProblems } = await parseCatalogs(results, this.#parser, {
      signal,
    })
    const problems = [
      ...findLocaleProblems(results, options),
      // A locale that is not listed has a problem of its own, its namespaces would only add noise
      ...findNamespaceProblems(
        results.filter(({ locale }) => options.locales.includes(locale)),
        options
      ),
      ...parsingProblems,
    ]
    const files = problems.length === 0 ? this.#linker.link(this.#render(catalogs, options)) : []

    return { catalogs, files, problems }
  }

  #render(
    catalogs: DeepReadonly<Catalog[]>,
    {
      locales,
      sourceLocale,
      defaultLocale,
      outDir,
      files: customFiles = {},
      names: customNames = {},
    }: DeepReadonly<CheckOptions, AbortSignal>
  ): FileLayout[] {
    // Setup

    const names = { ...Codegen.defaultNames, ...omitUndefined(customNames) }
    const files = { ...Codegen.defaultFiles, ...omitUndefined(customFiles) }
    const sourceCatalogs = catalogs.filter(({ locale }) => locale === sourceLocale)
    const namespaces = sourceCatalogs.map(({ namespace }) => namespace)
    const renderer = this.#renderer

    // Render

    // Keys in the order of `ModuleNames`: the order of the exports in a file
    const declarations: Record<keyof ModuleNames, Declaration | undefined> = {
      locales: renderer.renderLocales({ name: names.locales, locales }),
      defaultLocale:
        defaultLocale != null
          ? renderer.renderDefaultLocale({ name: names.defaultLocale, locale: defaultLocale })
          : undefined,
      namespaces: renderer.renderNamespaces({ name: names.namespaces, namespaces }),
      localeType: renderer.renderLocaleType({ name: names.localeType, locales }),
      namespaceType: renderer.renderNamespaceType({ name: names.namespaceType, namespaces }),
      messagesType: renderer.renderMessagesType({
        name: names.messagesType,
        catalogs: sourceCatalogs,
      }),
      loadMessages: renderer.renderLoadMessages({
        name: names.loadMessages,
        localeTypeName: names.localeType,
        messagesTypeName: names.messagesType,
        catalogs,
      }),
    }

    // Lay out

    // Files in the order of their first export; by path, so `./types.ts` and `types.ts` are one
    const declarationsByPath = Map.groupBy(
      Object.entries(omitUndefined(declarations)) as [keyof ModuleNames, Declaration][],
      ([key]) => path.resolve(outDir, files[key])
    )

    return Array.from(declarationsByPath, ([filePath, entries]) => ({
      path: filePath,
      declarations: entries.map(([, declaration]) => declaration),
    }))
  }
}
