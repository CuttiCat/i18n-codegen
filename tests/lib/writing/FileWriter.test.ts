import assert from "node:assert/strict"
import { readdir, readFile } from "node:fs/promises"
import path from "node:path"
import { test } from "node:test"
import { createFileTree, withTempDir } from "@cutticat/fs-extras"
import { FileWriter } from "#/writing/index.ts"

const writer = new FileWriter()

test("FileWriter.write creates directories and replaces existing files", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { "old.ts": "a much longer old content" })
    const files = [
      { path: path.join(dir, "old.ts"), content: "new" },
      { path: path.join(dir, "i18n", "generated", "types.ts"), content: "types" },
    ]

    await writer.write(files)

    for (const file of files) assert.strictEqual(await readFile(file.path, "utf8"), file.content)
  })
})

test("FileWriter.findOutdated returns missing and different files and writes nothing", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { "fresh.ts": "same", "changed.ts": "old" })
    const files = [
      { path: path.join(dir, "missing.ts"), content: "new" },
      { path: path.join(dir, "fresh.ts"), content: "same" },
      { path: path.join(dir, "changed.ts"), content: "new" },
    ]

    assert.deepStrictEqual(await writer.findOutdated(files), [
      path.join(dir, "missing.ts"),
      path.join(dir, "changed.ts"),
    ])
    assert.deepStrictEqual((await readdir(dir)).sort(), ["changed.ts", "fresh.ts"])
    assert.strictEqual(await readFile(path.join(dir, "changed.ts"), "utf8"), "old")
  })
})

test("FileWriter rejects with the reason of an aborted signal and writes nothing", async () => {
  await withTempDir(async dir => {
    const files = [{ path: path.join(dir, "out", "types.ts"), content: "types" }]
    const signal = AbortSignal.abort(new Error("Stopped"))

    await assert.rejects(() => writer.write(files, { signal }), { message: "Stopped" })
    await assert.rejects(() => writer.findOutdated(files, { signal }), { message: "Stopped" })
    assert.deepStrictEqual(await readdir(dir), [])
  })
})

test("FileWriter.write aborted halfway keeps the written files and skips the rest", async () => {
  await withTempDir(async dir => {
    const controller = new AbortController()
    const first = {
      path: path.join(dir, "first.ts"),
      get content() {
        controller.abort(new Error("Stopped"))
        return "first"
      },
    }
    const second = { path: path.join(dir, "second.ts"), content: "second" }
    const { signal } = controller

    await assert.rejects(() => writer.write([first, second], { signal }), { message: "Stopped" })
    assert.deepStrictEqual(await readdir(dir), ["first.ts"])
    assert.strictEqual(await readFile(first.path, "utf8"), "first")
  })
})

test("FileWriter.write resolves when the signal aborts during the last file", async () => {
  await withTempDir(async dir => {
    const controller = new AbortController()
    const file = {
      path: path.join(dir, "last.ts"),
      get content() {
        controller.abort()
        return "last"
      },
    }

    await writer.write([file], { signal: controller.signal })

    assert.strictEqual(await readFile(file.path, "utf8"), "last")
  })
})

test("FileWriter.findOutdated rejects when a path exists but cannot be read", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { "types.ts": { "nested.ts": "" } })
    const files = [{ path: path.join(dir, "types.ts"), content: "types" }]

    await assert.rejects(() => writer.findOutdated(files), { code: "EISDIR" })
  })
})
