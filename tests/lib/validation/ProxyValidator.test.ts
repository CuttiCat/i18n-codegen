import assert from "node:assert/strict"
import { test } from "node:test"
import { ProxyValidator, type Validator } from "#/validation/index.ts"

const validator: Validator = {
  validate: async ({ catalogs, sourceLocale }) => [
    { message: `${catalogs.length} catalogs`, locale: sourceLocale },
  ],
}

test("ProxyValidator forwards the call", async () => {
  assert.deepStrictEqual(
    await new ProxyValidator(validator).validate({ catalogs: [], sourceLocale: "en" }),
    [{ message: "0 catalogs", locale: "en" }]
  )
})
