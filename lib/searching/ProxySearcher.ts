import type { Searcher, SearchOptions, SearchResult } from "./Searcher.ts"

/**
 * Forwards every call to another searcher. A subclass overrides only what should change.
 *
 * @example
 * ```typescript
 * class PublicSearcher extends ProxySearcher {
 *   override async search(options?: Readonly<SearchOptions>): Promise<SearchResult[]> {
 *     const results = await super.search(options)
 *     return results.filter(({ namespace }) => namespace[0] !== "admin")
 *   }
 * }
 *
 * const searcher = new PublicSearcher(new FileSearcher({ dir: "./messages" }))
 * ```
 */
export class ProxySearcher implements Searcher {
  // Fields

  /** Searcher that receives every call. */
  protected readonly _searcher: Searcher

  // Constructor

  /**
   * Creates a proxy.
   *
   * @param searcher - Searcher to forward the calls to.
   */
  constructor(searcher: Searcher) {
    this._searcher = searcher
  }

  // Methods

  /** @inheritdoc */
  search(options?: Readonly<SearchOptions>): Promise<SearchResult[]> {
    return this._searcher.search(options)
  }
}
