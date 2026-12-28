import assert from "node:assert/strict"
import { test } from "node:test"
import { JsonParser } from "#/parsing/index.ts"

const parser = new JsonParser()

test("JsonParser returns nested messages", async () => {
  const messages = { title: "Բարև", form: { submit: "Send", errors: {} } }

  assert.deepStrictEqual(await parser.parse(encode(messages)), messages)
})

test("JsonParser accepts an empty object", async () => {
  assert.deepStrictEqual(await parser.parse(encode({})), {})
})

test("JsonParser rejects invalid JSON", async () => {
  await assert.rejects(() => parser.parse(new TextEncoder().encode('{ "title": ')), SyntaxError)
})

test("JsonParser rejects content that is not an object", async () => {
  for (const [content, type] of [
    [null, "null"],
    [["Hello"], "array"],
    ["Hello", "string"],
  ] as const) {
    await assert.rejects(() => parser.parse(encode(content)), {
      name: "TypeError",
      message: `Expected an object, got ${type}`,
    })
  }
})

test("JsonParser skips a byte order mark", async () => {
  assert.deepStrictEqual(await parser.parse(new TextEncoder().encode('\uFEFF{"title":"Hi"}')), {
    title: "Hi",
  })
})

test("JsonParser rejects content that is not UTF-8", async () => {
  // "Привет" in Windows-1251
  const content = Uint8Array.from([0x22, 0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2, 0x22])

  await assert.rejects(() => parser.parse(content), {
    name: "TypeError",
    code: "ERR_ENCODING_INVALID_ENCODED_DATA",
  })
})

test("JsonParser lists every value that is not a string or an object", async () => {
  const content = { title: null, form: { "max-length": 10, hints: ["a"], submit: "Send" } }

  await assert.rejects(() => parser.parse(encode(content)), {
    name: "TypeError",
    message: [
      "title: expected a string or an object, got null",
      'form["max-length"]: expected a string or an object, got number',
      "form.hints: expected a string or an object, got array",
    ].join("\n"),
  })
})

// Helpers

function encode(content: unknown): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(content))
}
