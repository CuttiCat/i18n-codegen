import { compareCodeUnits } from "@cutticat/text"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import type { Parser } from "../parsing/index.ts"
import type { SearchResult } from "../searching/index.ts"
import type { Catalog, CatalogId, Problem } from "../types.ts"

/**
 * Compares catalogs by locale, then by namespace, in UTF-16 code units: the order does not depend
 * on the machine or its locale.
 *
 * @param a - First catalog.
 * @param b - Second catalog.
 * @returns A negative number when `a` goes first, a positive one when `b` does, zero for equal ids.
 */
export function compareCatalogIds(a: DeepReadonly<CatalogId>, b: DeepReadonly<CatalogId>): number {
  return (
    compareCodeUnits(a.locale, b.locale) ||
    compareCodeUnits(a.namespace.join("."), b.namespace.join("."))
  )
}

/** Options for {@link parseCatalogs}. */
export type ParseCatalogsOptions = FullyUndefinable<{
  /** Aborts the reading. An abort is not a problem of a file: it rejects the whole call. */
  signal: AbortSignal
}>

/** Result of {@link parseCatalogs}. */
export type ParseCatalogsResult = {
  /** Catalogs of the files that were parsed, in the order of the results. */
  catalogs: Catalog[]
  /** Problems of the files that failed, each with its locale and namespace. */
  problems: Problem[]
}

/**
 * Fetches and parses every found file at once. A file that fails becomes a problem, so one broken
 * file does not hide the others.
 *
 * @param results - Found files.
 * @param parser - Parses the content of a file.
 * @param options - Abort signal.
 * @returns Catalogs in the order of the results, and the problems of the files that failed.
 * @throws {unknown} When the signal aborts: its reason, a `DOMException` by default.
 */
export async function parseCatalogs(
  results: DeepReadonly<SearchResult[]>,
  parser: Parser,
  { signal }: Readonly<ParseCatalogsOptions> = {}
): Promise<ParseCatalogsResult> {
  const parsed = await Promise.all(
    results.map(async result => {
      // `fetch` is called on the result: a searcher may return objects whose method uses `this`
      const { locale, namespace, importPath } = result
      const place = { locale, namespace: [...namespace] }

      try {
        return {
          catalog: {
            ...place,
            importPath,
            messages: await parser.parse(await result.fetch({ signal })),
          },
        }
      } catch (error) {
        if (signal?.aborted) throw signal.reason

        return {
          problem: { message: Error.isError(error) ? error.message : String(error), ...place },
        }
      }
    })
  )

  return {
    catalogs: parsed.flatMap(({ catalog }) => (catalog != null ? [catalog] : [])),
    problems: parsed.flatMap(({ problem }) => (problem != null ? [problem] : [])),
  }
}
