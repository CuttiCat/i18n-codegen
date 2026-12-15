import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import type { Catalog, Problem } from "../types.ts"

/** Options for {@link Validator.validate}. */
export type ValidateOptions = {
  /** Catalogs of every locale. Every locale has the same namespaces: the caller checks it. */
  catalogs: Catalog[]
  /** Locale to compare the others with, one of those in the catalogs. */
  sourceLocale: string
} & FullyUndefinable<{
  /** Aborts a check that does I/O, such as a request to a translation service. */
  signal: AbortSignal
}>

/** Looks for one kind of mistakes in the messages. */
export type Validator = {
  /**
   * Checks the messages of all locales together.
   *
   * @param options - What to check.
   * @returns All problems; empty when everything is fine.
   * @throws {unknown} Only when the check cannot run: the options are wrong, a service it needs is
   *   unavailable, or the signal aborts. Mistakes in the messages go to the result.
   */
  validate(options: DeepReadonly<ValidateOptions, AbortSignal>): Promise<Problem[]>
}
