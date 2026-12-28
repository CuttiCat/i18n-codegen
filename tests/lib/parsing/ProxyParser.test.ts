import assert from "node:assert/strict"
import { test } from "node:test"
import { type Parser, ProxyParser } from "#/parsing/index.ts"

const parser: Parser = { parse: async content => ({ content: new TextDecoder().decode(content) }) }

test("ProxyParser forwards the call", async () => {
  assert.deepStrictEqual(await new ProxyParser(parser).parse(new TextEncoder().encode("Hi")), {
    content: "Hi",
  })
})
