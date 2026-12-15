import { assertMessageTree } from "@cutticat/i18n"
import type { MessageTree } from "../types.ts"
import type { Parser } from "./Parser.ts"

/** Parses messages from JSON in UTF-8. */
export class JsonParser implements Parser {
  // Fields

  readonly #decoder = new TextDecoder("utf-8", { fatal: true })

  // Methods

  /**
   * @inheritdoc
   * @throws {TypeError} When the content is not valid UTF-8, or not a message tree; for a tree
   *   lists every wrong value.
   * @throws {SyntaxError} When the content is not valid JSON.
   */
  async parse(content: Uint8Array): Promise<MessageTree> {
    const text = this.#decoder.decode(content)
    const json: unknown = JSON.parse(text)

    assertMessageTree(json)

    return json
  }
}
