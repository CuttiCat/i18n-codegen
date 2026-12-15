import { constants, readdir, readFile } from "node:fs/promises"
import path from "node:path"
import {
  type FindFilesInDir,
  findFilesByExtensions,
  getFileType,
  isPathInside,
} from "@cutticat/fs-extras"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import type { FetchOptions, SearchOptions, Searcher, SearchResult } from "./Searcher.ts"

export type { FindFilesInDir } from "@cutticat/fs-extras"

/** Options for {@link FileSearcher}. */
export type FileSearcherOptions = {
  /**
   * Directory with one subdirectory per locale. A relative path resolves against the working
   * directory of the process when the searcher is created.
   */
  dir: string
} & FullyUndefinable<{
  /**
   * Finds the message files in one locale directory, nested ones included. Returned paths must be
   * inside that directory. Defaults to {@link FileSearcher.defaultFind}.
   */
  find: FindFilesInDir
}>

/** Options for {@link FileSearcher.byExtensions}. */
export type FileSearcherByExtensionsOptions = Pick<FileSearcherOptions, "dir"> & {
  /** File extensions, with or without a dot: `.json`, `yaml`. Case matters, as for imports. */
  extensions: string[]
}

/**
 * Finds message files laid out as `<dir>/<locale>/<namespace>`: `hy/pages/home.json` is the
 * namespace `["pages", "home"]` of the locale `hy`.
 *
 * Files next to the locale directories are ignored. So are hidden files and directories at any
 * level, such as `.git` or `en/.cache`, the ones `find` returns included. A symbolic link to a
 * directory is a locale like any other, and a broken one is skipped. Inside a locale the
 * default `find` skips symbolic links. An unreadable file is found, and reading it fails.
 */
export class FileSearcher implements Searcher {
  // Static

  /** Finds JSON files at any depth. */
  static readonly defaultFind: FindFilesInDir = findByExtensions([".json"])

  /**
   * Creates a searcher of the files with the given extensions at any depth.
   *
   * @param options - Messages directory and file extensions.
   * @returns A new searcher.
   *
   * @example
   * ```typescript
   * const searcher = FileSearcher.byExtensions({ dir: "./messages", extensions: [".yaml"] })
   * ```
   */
  static byExtensions({
    dir,
    extensions,
  }: DeepReadonly<FileSearcherByExtensionsOptions>): FileSearcher {
    return new FileSearcher({ dir, find: findByExtensions(extensions) })
  }

  // Fields

  readonly #dir: string
  readonly #find: FindFilesInDir

  // Constructor

  /**
   * Creates a searcher that lists the files of every locale with `find`.
   *
   * @param options - Messages directory and the file search.
   */
  constructor({ dir, find = FileSearcher.defaultFind }: Readonly<FileSearcherOptions>) {
    this.#dir = path.resolve(dir)
    this.#find = find
  }

  // Methods

  // - Public

  /**
   * @inheritdoc
   * @throws {Error} When the messages directory does not exist or cannot be read, or `find`
   *   returns a path outside the locale directory.
   * @throws {unknown} When the signal aborts: its reason, a `DOMException` by default.
   */
  async search({ signal }: Readonly<SearchOptions> = {}): Promise<SearchResult[]> {
    // `readdir` and `find` take no signal: the search stops between them
    signal?.throwIfAborted()
    const locales = await this.#findLocales()
    signal?.throwIfAborted()
    const results = await Promise.all(locales.map(locale => this.#searchLocale(locale)))

    return results.flat()
  }

  // - Private

  async #findLocales(): Promise<string[]> {
    const names = (await readdir(this.#dir)).filter(name => !isHidden(name))
    const types = await Promise.all(
      names.map(name => getFileType(path.join(this.#dir, name), true))
    )

    return names.filter((_, index) => types[index] === "directory")
  }

  async #searchLocale(locale: string): Promise<SearchResult[]> {
    const localeDir = path.join(this.#dir, locale)
    const files = await this.#find(localeDir)

    return files.flatMap(file => {
      const importPath = path.resolve(localeDir, file)
      if (!isPathInside(importPath, localeDir)) {
        throw new Error(`find returned ${file}, which is outside ${localeDir}`)
      }

      const { dir, name } = path.parse(path.relative(localeDir, importPath))
      const namespace = path.join(dir, name).split(path.sep)
      if (namespace.some(isHidden)) return []

      const fetch = ({ signal }: Readonly<FetchOptions> = {}) => readFile(importPath, { signal })

      return [{ locale, namespace, importPath, fetch }]
    })
  }
}

// Helpers

/** Creates a `find` of the files with the given extensions at any depth. */
function findByExtensions(extensions: readonly string[]): FindFilesInDir {
  // A later change of the caller's array must not affect the searcher
  const ownExtensions = [...extensions]
  // Existence only: an unreadable file must fail its reading, not vanish from the namespaces
  const options = { type: "down", caseSensitive: true, flags: constants.F_OK } as const
  return dir => findFilesByExtensions(dir, ownExtensions, options)
}

/** Tells whether a file or directory name is hidden: `.git`. */
function isHidden(name: string): boolean {
  return name.startsWith(".")
}
