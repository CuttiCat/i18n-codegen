import type { MessageTree } from "../types.ts"

/** Turns the raw content of one namespace into messages. */
export type Parser = {
  /**
   * Parses raw content.
   *
   * @param content - Content as it is stored.
   * @returns Parsed messages.
   * @throws {Error} When the content has a wrong format or holds anything but strings and objects.
   */
  parse(content: Uint8Array): Promise<MessageTree>
}
