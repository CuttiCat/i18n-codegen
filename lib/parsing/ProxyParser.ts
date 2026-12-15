import type { MessageTree } from "../types.ts"
import type { Parser } from "./Parser.ts"

/**
 * Forwards every call to another parser. A subclass overrides only what should change.
 *
 * @example
 * ```typescript
 * class NotelessParser extends ProxyParser {
 *   override async parse(content: Uint8Array): Promise<MessageTree> {
 *     const { $note, ...messages } = await super.parse(content)
 *     return messages
 *   }
 * }
 *
 * const parser = new NotelessParser(new JsonParser())
 * ```
 */
export class ProxyParser implements Parser {
  // Fields

  /** Parser that receives every call. */
  protected readonly _parser: Parser

  // Constructor

  /**
   * Creates a proxy.
   *
   * @param parser - Parser to forward the calls to.
   */
  constructor(parser: Parser) {
    this._parser = parser
  }

  // Methods

  /** @inheritdoc */
  parse(content: Uint8Array): Promise<MessageTree> {
    return this._parser.parse(content)
  }
}
