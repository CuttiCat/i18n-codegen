import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import { readFile } from "node:fs/promises"
import path from "node:path"
import { test } from "node:test"
import { promisify } from "node:util"
import { createFileTree, withTempDir } from "@cutticat/fs-extras"

const run = promisify(execFile)
const bin = path.resolve(import.meta.dirname, "../../../bin/i18n-codegen/index.ts")

test("i18n-codegen prints written files relative to the working directory, then up to date", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: { "common.json": '{ "title": "Hi" }' } } })
    const args = [bin, "generate", "messages", "--locales", "en", "--source", "en", "--out", "out"]

    assert.strictEqual(
      (await run("node", args, { cwd: dir })).stdout,
      ["out/constants.ts", "out/types.ts", "out/loading.ts", ""].map(toNative).join("\n")
    )
    assert.strictEqual((await run("node", args, { cwd: dir })).stdout, "Up to date\n")
  })
})

test("i18n-codegen generate --force writes the up-to-date files too", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: { "common.json": "{}" } } })
    const args = [bin, "generate", "messages", "--locales", "en", "--source", "en", "--out", "out"]
    await run("node", args, { cwd: dir })

    assert.strictEqual(
      (await run("node", [...args, "--force"], { cwd: dir })).stdout,
      ["out/constants.ts", "out/types.ts", "out/loading.ts", ""].map(toNative).join("\n")
    )
  })
})

test("i18n-codegen check prints an outdated file relative to the working directory", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: { "common.json": "{}" } } })
    const args = ["messages", "--locales", "en", "--source", "en", "--out", "out"]
    await run("node", [bin, "generate", ...args], { cwd: dir })
    await createFileTree(dir, { out: { "types.ts": "changed" } })

    await assert.rejects(() => run("node", [bin, "check", ...args], { cwd: dir }), {
      code: 1,
      stderr: `${toNative("out/types.ts")}: out of date, generate it again\n\nProblems found: 1\n`,
    })
  })
})

test("i18n-codegen prints the version of the package", async () => {
  const { version } = JSON.parse(await readFile(path.resolve("package.json"), "utf8"))
  assert.strictEqual((await run("node", [bin, "--version"])).stdout, `${version}\n`)
})

test("i18n-codegen check prints the problems and exits with 1", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: { "common.json": "{}" } } })
    const args = [bin, "check", "messages", "--locales", "en,ru", "--source", "en", "--out", "out"]

    await assert.rejects(() => run("node", args, { cwd: dir }), {
      code: 1,
      stderr: "ru: no messages found\n\nProblems found: 1\n",
    })
  })
})

test("i18n-codegen lists every setting that is in neither place", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { "cutticat-i18n-codegen.json": '{ "source": "en" }' })

    await assert.rejects(() => run("node", [bin, "check", "m", "--out", "o"], { cwd: dir }), {
      code: 1,
      stderr: "✖ Set it on the command line or in the config\n  → at locales\n",
    })
    await assert.rejects(() => run("node", [bin, "check", "--out", "o"], { cwd: dir }), {
      code: 1,
      stderr: /at messages\n.*\n.*at locales\n$/,
    })
  })
})

test("i18n-codegen gives every export its exact name in both commands", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: { "common.json": "{}" } } })
    const module = ["--locales", "en", "--source", "en", "--default", "en", "--out", "out"]
    const names = [
      ["--locales-name", "a"],
      ["--default-locale-name", "b"],
      ["--namespaces-name", "c"],
      ["--locale-type-name", "D"],
      ["--namespace-type-name", "E"],
      ["--messages-type-name", "F"],
      ["--load-messages-name", "g"],
    ].flat()
    const args = ["messages", ...module, "--single-file", "index.ts", ...names]
    await run("node", [bin, "generate", ...args], { cwd: dir })
    await run("node", [bin, "check", ...args], { cwd: dir })

    const code = await readFile(path.join(dir, "out/index.ts"), "utf8")
    assert.deepStrictEqual(
      Array.from(code.matchAll(/^export (?:async )?\w+ (\w+)/gm), ([, name]) => name),
      ["a", "b", "c", "D", "E", "F", "g"]
    )
  })
})

test("i18n-codegen finds the config from the working directory up, options win", async () => {
  await withTempDir(async dir => {
    const config = { locales: ["en", "ru"], source: "en", pluralSuffixes: true }
    await createFileTree(dir, {
      "cutticat-i18n-codegen.json": JSON.stringify(config),
      app: {
        messages: {
          en: { "common.json": '{ "item_one": "item", "item_other": "items" }' },
          ru: {
            "common.json":
              '{ "item_one": "a", "item_few": "b", "item_many": "c", "item_other": "d" }',
          },
        },
      },
    })
    const args = ["messages", "--out", "out"]
    await run("node", [bin, "generate", ...args], { cwd: path.join(dir, "app") })
    await run("node", [bin, "check", ...args], { cwd: path.join(dir, "app") })

    await assert.rejects(
      () =>
        run("node", [bin, "check", ...args, "--no-plural-suffixes"], {
          cwd: path.join(dir, "app"),
        }),
      { code: 1, stderr: /item_few: extra key/ }
    )
    await assert.rejects(
      () => run("node", [bin, "check", ...args, "--locales", "en"], { cwd: path.join(dir, "app") }),
      {
        code: 1,
        stderr: /^ru: /,
      }
    )
  })
})

test("i18n-codegen runs without arguments when --config has them all", async () => {
  await withTempDir(async dir => {
    const config = { messages: "messages", locales: ["en"], source: "en", out: "out" }
    await createFileTree(dir, {
      app: { "i18n.json": JSON.stringify(config), messages: { en: { "common.json": "{}" } } },
    })

    assert.strictEqual(
      (await run("node", [bin, "generate", "--config", "app/i18n.json"], { cwd: dir })).stdout,
      ["app/out/constants.ts", "app/out/types.ts", "app/out/loading.ts", ""]
        .map(toNative)
        .join("\n")
    )
    // The argument wins over the config
    await assert.rejects(
      () => run("node", [bin, "generate", "other", "--config", "app/i18n.json"], { cwd: dir }),
      { code: 1, stderr: /ENOENT.*other/ }
    )
  })
})

test("i18n-codegen rejects --single-file that is not a module", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { messages: { en: { "common.json": "{}" } } })
    const args = ["messages", "--locales", "en", "--source", "en", "--out", "out"]

    await assert.rejects(
      () => run("node", [bin, "generate", ...args, "--single-file", "index.js"], { cwd: dir }),
      { code: 1, stderr: /index\.js must be a \.ts or \.mts module/ }
    )
  })
})

// Helpers

function toNative(file: string): string {
  return file.replaceAll("/", path.sep)
}
