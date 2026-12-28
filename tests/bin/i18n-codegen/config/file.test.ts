import assert from "node:assert/strict"
import path from "node:path"
import { test } from "node:test"
import { createFileTree, withTempDir } from "@cutticat/fs-extras"
import { loadConfigFile } from "#bin/i18n-codegen/config/file.ts"

test("loadConfigFile resolves the directories against the file", async () => {
  await withConfig({ messages: "m", out: "../out", source: "en" }, async file => {
    assert.deepStrictEqual(await loadConfigFile(file), {
      messages: path.join(path.dirname(file), "m"),
      out: path.resolve(path.dirname(file), "../out"),
      source: "en",
    })
  })
})

test("loadConfigFile rejects a wrong config and names the file and the field", async () => {
  const cases = [
    [[], /expected object/],
    [{ locale: "en" }, /Unrecognized key: "locale"/],
    [{ locales: "en,ru" }, /expected array.*\n.*at locales/],
    [{ locales: ["en", ""] }, /Empty locale\n.*at locales\[1\]/],
    [{ source: null }, /expected string.*\n.*at source/],
  ] as const

  for (const [config, message] of cases) {
    await withConfig(config, async file => {
      await assert.rejects(
        () => loadConfigFile(file),
        (error: Error) => error.message.startsWith(file) && message.test(error.message)
      )
    })
  }
  await assert.rejects(() => loadConfigFile("no.json"), /^Error: no\.json: /)
})

// Helpers

async function withConfig(config: unknown, run: (file: string) => Promise<void>): Promise<void> {
  await withTempDir(async dir => {
    await createFileTree(dir, { app: { "i18n.json": JSON.stringify(config) } })
    await run(path.join(dir, "app/i18n.json"))
  })
}
