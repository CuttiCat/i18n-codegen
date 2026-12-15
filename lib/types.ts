import type { MessageTree } from "@cutticat/i18n"
import type { FullyUndefinable } from "@cutticat/types"

export type { MessageTree } from "@cutticat/i18n"

/** Identifies a catalog: one namespace in one locale. */
export type CatalogId = {
  /** Locale, `hy`. */
  locale: string
  /** Path segments of the namespace: `["pages", "home"]` is `pages.home`. */
  namespace: string[]
}

/** Points to a catalog: which one it is and where to import it from. */
export type CatalogRef = CatalogId & {
  /**
   * What the generated code imports to get the messages.
   *
   * A file on disk is an absolute path: the searcher does not know where the generated files go, so
   * a later stage makes it relative. Anything else is used as is, `@acme/messages/hy/common.json`.
   */
  importPath: string
}

/** Points to the messages of a namespace where the locale does not matter. */
export type NamespaceRef = Omit<CatalogRef, "locale">

/** Parsed messages of one namespace in one locale. */
export type Catalog = CatalogRef & {
  /** The messages themselves. */
  messages: MessageTree
}

/**
 * Converts {@link CatalogRef} `importPath` to the specifier for the file the code goes to:
 * `/app/messages/hy/common.json` to `../messages/hy/common.json`.
 */
export type ResolveImport = (importPath: string) => string

/** Rendered constant, type or function that is not assigned to a file yet. */
export type Declaration = {
  /** Exported name. */
  name: string
  /**
   * Names of other declarations the code uses, all of them in type positions only. The linker adds
   * `import type` for those that end up in another file.
   */
  dependencies: string[]
  /**
   * Returns the code: an exported declaration without imports of its dependencies.
   *
   * @param resolveImport - Converts the paths of message files.
   * @returns Code without a trailing line break.
   */
  toCode(resolveImport: ResolveImport): string
}

/** Declarations that go to one file. */
export type FileLayout = {
  /** Absolute path of the file. */
  path: string
  /** Declarations in output order. */
  declarations: Declaration[]
}

/** Complete text of a generated file. */
export type GeneratedFile = {
  /** Absolute path of the file. */
  path: string
  /** Text to write. */
  content: string
}

/** Something wrong with the messages or the generated files, with the known parts of its place. */
export type Problem = {
  /** What is wrong, without the place: `missing key`. */
  message: string
} & FullyUndefinable<
  CatalogId & {
    /** Path of the message inside the namespace: `["form", "submit"]`. */
    key: string[]
    /** Absolute path of the generated file the problem is about. */
    file: string
  }
>
