import type { FullyUndefinable } from "@cutticat/types"
import type { CatalogRef } from "../types.ts"

/** Options for {@link SearchResult.fetch}. */
export type FetchOptions = FullyUndefinable<{
  /** Aborts the reading. */
  signal: AbortSignal
}>

/** Messages of one namespace in one locale, found but not read yet. */
export type SearchResult = CatalogRef & {
  /**
   * Reads the raw messages. The searcher does not parse them.
   *
   * @param options - Abort signal.
   * @returns Content as it is stored.
   */
  fetch(options?: Readonly<FetchOptions>): Promise<Uint8Array>
}

/** Options for {@link Searcher.search}. */
export type SearchOptions = FullyUndefinable<{
  /** Aborts the search. */
  signal: AbortSignal
}>

/** Finds messages in a source: a folder, a package, a database. */
export type Searcher = {
  /**
   * Finds the messages of every locale without reading them.
   *
   * @param options - Abort signal.
   * @returns One result per locale and namespace.
   */
  search(options?: Readonly<SearchOptions>): Promise<SearchResult[]>
}
