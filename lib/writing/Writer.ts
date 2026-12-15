import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import type { GeneratedFile } from "../types.ts"

/** Options for {@link Writer.write}. */
export type WriteOptions = FullyUndefinable<{
  /** Aborts the writing between files: the written ones stay, none is left cut short. */
  signal: AbortSignal
}>

/** Options for {@link Writer.findOutdated}. */
export type FindOutdatedOptions = FullyUndefinable<{
  /** Aborts the comparison. */
  signal: AbortSignal
}>

/** Stores the generated files and knows whether the stored ones are up to date. */
export type Writer = {
  /**
   * Stores the files, replacing the existing ones.
   *
   * @param files - Files to store.
   * @param options - Abort signal.
   */
  write(files: DeepReadonly<GeneratedFile[]>, options?: Readonly<WriteOptions>): Promise<void>

  /**
   * Finds files that {@link Writer.write} would create or change. Changes nothing.
   *
   * @param files - Files as they should be.
   * @param options - Abort signal.
   * @returns Paths of the missing and different files, in the given order.
   */
  findOutdated(
    files: DeepReadonly<GeneratedFile[]>,
    options?: Readonly<FindOutdatedOptions>
  ): Promise<string[]>
}
