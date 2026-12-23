import assert from "node:assert"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { test } from "node:test"
import { createFileTree, withTempDir } from "@cutticat/fs-extras"
import { type GenerateCommandOptions, generate } from "#bin/i18n-codegen/commands/generate.ts"

const locale = { "common.json": '{ "title": "Hi" }' }

test("generate writes three files, then nothing until forced", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: locale, ru: locale } })
    const messages = path.join(dir, "messages")
    const options = { locales: ["en", "ru"], source: "en", out: path.join(dir, "generated") }

    assert.deepStrictEqual(
      await generate(messages, options),
      ["constants.ts", "types.ts", "loading.ts"].map(name => path.join(options.out, name))
    )
    assert.deepStrictEqual(await generate(messages, options), [])
    assert.strictEqual((await generate(messages, { ...options, force: true })).length, 3)
  })
})

test("generate puts every export into --single-file", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: locale } })
    const out = path.join(dir, "generated")

    assert.deepStrictEqual(
      await generate(path.join(dir, "messages"), {
        locales: ["en"],
        source: "en",
        out,
        singleFile: "index.ts",
      }),
      [path.join(out, "index.ts")]
    )
  })
})

test("generate passes --default on", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: locale, ru: locale } })
    const options = { locales: ["en", "ru"], source: "en", default: "ru" }
    const [constants] = await generate(path.join(dir, "messages"), { ...options, out: dir })

    assert.match(
      await readFile(constants!, "utf8"),
      /^export const defaultLocale = "ru" as const$/m
    )
  })
})

test("generate puts --prefix into every name", async () => {
  const names = [
    "adminLocales",
    "adminDefaultLocale",
    "adminNamespaces",
    "AdminLocale",
    "AdminNamespace",
    "AdminMessages",
    "loadAdminMessages",
  ]

  assert.deepStrictEqual(await generateNames({ prefix: "admin" }), names)
  assert.deepStrictEqual(await generateNames({ prefix: "Admin" }), names)
})

test("generate takes exact names as they are, with --prefix too", async () => {
  assert.deepStrictEqual(await generateNames({ prefix: "admin", messagesTypeName: "PanelTexts" }), [
    "adminLocales",
    "adminDefaultLocale",
    "adminNamespaces",
    "AdminLocale",
    "AdminNamespace",
    "PanelTexts",
    "loadAdminMessages",
  ])
})

test("generate rejects with every problem of the module", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: locale } })

    await assert.rejects(
      () =>
        generate(path.join(dir, "messages"), {
          locales: ["en", "ru"],
          source: "en",
          out: path.join(dir, "generated"),
        }),
      { name: "CodegenError", problems: [{ message: "no messages found", locale: "ru" }] }
    )
  })
})

// Helpers

/** Names of the exports in their order in the file. */
async function generateNames(
  options: Readonly<Pick<GenerateCommandOptions, "prefix" | "messagesTypeName">>
): Promise<string[]> {
  return withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: locale } })
    const [file] = await generate(path.join(dir, "messages"), {
      locales: ["en"],
      source: "en",
      default: "en",
      out: dir,
      singleFile: "index.ts",
      ...options,
    })

    const code = await readFile(file!, "utf8")
    return Array.from(code.matchAll(/^export (?:async )?\w+ (\w+)/gm), ([, name]) => name!)
  })
}
