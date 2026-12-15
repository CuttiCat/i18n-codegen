import type { DeepReadonly } from "@cutticat/types"
import type { GeneratedFile } from "../types.ts"
import type { FindOutdatedOptions, WriteOptions, Writer } from "./Writer.ts"

/**
 * Forwards every call to another writer. A subclass overrides only what should change.
 *
 * @example
 * ```typescript
 * class LoggingWriter extends ProxyWriter {
 *   override async write(
 *     files: DeepReadonly<GeneratedFile[]>,
 *     options?: Readonly<WriteOptions>
 *   ): Promise<void> {
 *     await super.write(files, options)
 *     for (const { path } of files) console.log(`Wrote ${path}`)
 *   }
 * }
 *
 * const writer = new LoggingWriter(new FileWriter())
 * ```
 */
export class ProxyWriter implements Writer {
  // Fields

  /** Writer that receives every call. */
  protected readonly _writer: Writer

  // Constructor

  /**
   * Creates a proxy.
   *
   * @param writer - Writer to forward the calls to.
   */
  constructor(writer: Writer) {
    this._writer = writer
  }

  // Methods

  /** @inheritdoc */
  write(files: DeepReadonly<GeneratedFile[]>, options?: Readonly<WriteOptions>): Promise<void> {
    return this._writer.write(files, options)
  }

  /** @inheritdoc */
  findOutdated(
    files: DeepReadonly<GeneratedFile[]>,
    options?: Readonly<FindOutdatedOptions>
  ): Promise<string[]> {
    return this._writer.findOutdated(files, options)
  }
}
