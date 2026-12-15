import type { DeepReadonly } from "@cutticat/types"
import type { FileLayout, GeneratedFile } from "../types.ts"

/** Turns declarations into files: joins the code, resolves paths and adds imports. */
export type Linker = {
  /**
   * Links the files together. Writes nothing to disk, and the same input gives the same text.
   *
   * @param files - What goes where. One element means a single file with everything.
   * @returns One file per layout, in the same order.
   * @throws {Error} When a dependency is not in any file, two declarations share a name, or a file
   *   cannot import a message file, such as one on another drive.
   */
  link(files: DeepReadonly<FileLayout[]>): GeneratedFile[]
}
