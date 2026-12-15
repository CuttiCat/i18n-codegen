import type { DeepReadonly } from "@cutticat/types"
import type { FileLayout, GeneratedFile } from "../types.ts"
import type { Linker } from "./Linker.ts"

/**
 * Forwards every call to another linker. A subclass overrides only what should change.
 *
 * @example
 * ```typescript
 * class WindowsLinker extends ProxyLinker {
 *   override link(files: DeepReadonly<FileLayout[]>): GeneratedFile[] {
 *     return super
 *       .link(files)
 *       .map(file => ({ ...file, content: file.content.replaceAll("\n", "\r\n") }))
 *   }
 * }
 *
 * const linker = new WindowsLinker(new TypeScriptLinker())
 * ```
 */
export class ProxyLinker implements Linker {
  // Fields

  /** Linker that receives every call. */
  protected readonly _linker: Linker

  // Constructor

  /**
   * Creates a proxy.
   *
   * @param linker - Linker to forward the calls to.
   */
  constructor(linker: Linker) {
    this._linker = linker
  }

  // Methods

  /** @inheritdoc */
  link(files: DeepReadonly<FileLayout[]>): GeneratedFile[] {
    return this._linker.link(files)
  }
}
