import { readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { ensureDirectoryExists } from "@cutticat/fs-extras"
import type { DeepReadonly } from "@cutticat/types"
import type { GeneratedFile } from "../types.ts"
import type { FindOutdatedOptions, WriteOptions, Writer } from "./Writer.ts"

/** Writes files to disk and creates missing directories. */
export class FileWriter implements Writer {
  // Methods

  /**
   * @inheritdoc
   * @throws {Error} When a directory cannot be created or a file cannot be written.
   * @throws {unknown} When the signal aborts: its reason, a `DOMException` by default.
   */
  async write(
    files: DeepReadonly<GeneratedFile[]>,
    { signal }: Readonly<WriteOptions> = {}
  ): Promise<void> {
    for (const file of files) {
      // Between the files only: an abort inside `writeFile` may leave a file cut short
      signal?.throwIfAborted()
      await ensureDirectoryExists(path.dirname(file.path))
      await writeFile(file.path, file.content)
    }
  }

  /**
   * @inheritdoc
   * @throws {Error} When a file exists but cannot be read.
   * @throws {unknown} When the signal aborts: its reason, a `DOMException` by default.
   */
  async findOutdated(
    files: DeepReadonly<GeneratedFile[]>,
    { signal }: Readonly<FindOutdatedOptions> = {}
  ): Promise<string[]> {
    const outdated: string[] = []

    for (const file of files) {
      const content = await readFile(file.path, { encoding: "utf8", signal }).catch(readError)
      if (content !== file.content) outdated.push(file.path)
    }

    return outdated

    // Helpers

    /** Turns a missing file into `undefined`; throws the reason of an abort, rethrows the rest. */
    function readError(error: unknown): undefined {
      // `readFile` rejects with an `AbortError` of its own, the reason only in `cause`
      if (signal?.aborted) throw signal.reason
      if (Error.isError(error) && "code" in error && error.code === "ENOENT") return undefined

      throw error
    }
  }
}
