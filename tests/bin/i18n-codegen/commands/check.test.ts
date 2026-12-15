import assert from "node:assert"
import path from "node:path"
import { test } from "node:test"
import { createFileTree, withTempDir } from "@cutticat/fs-extras"
import { formatProblem } from "#/index.ts"
import { check } from "#bin/i18n-codegen/commands/check.ts"
import { generate } from "#bin/i18n-codegen/commands/generate.ts"

test("check compares plural forms as keys unless --plural-suffixes", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, {
      messages: {
        en: { "common.json": '{ "items_one": "item", "items_other": "items" }' },
        ru: { "common.json": '{ "items_one": "товар", "items_few": "товара" }' },
      },
    })
    const messages = path.join(dir, "messages")
    const options = { locales: ["en", "ru"], source: "en", out: path.join(dir, "generated") }
    await generate(messages, options)

    assert.deepStrictEqual((await check(messages, options)).map(formatProblem), [
      "ru, common, items_other: missing key",
      "ru, common, items_few: extra key",
    ])
    assert.deepStrictEqual(
      (await check(messages, { ...options, pluralSuffixes: true })).map(formatProblem),
      ["ru, common, items_many: missing key", "ru, common, items_other: missing key"]
    )
  })
})
