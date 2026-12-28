import assert from "node:assert/strict"
import { chmod, symlink } from "node:fs/promises"
import path from "node:path"
import { test } from "node:test"
import { createFileTree, withTempDir } from "@cutticat/fs-extras"
import { FileSearcher, type Searcher } from "#/searching/index.ts"

test("FileSearcher finds JSON files of every locale by default, with the extension in lower case", async () => {
  await withTempDir(async dir => {
    const locale = {
      "common.json": "{}",
      "legacy.JSON": "{}",
      "notes.md": "",
      pages: { "home.json": "{}" },
    }
    await createFileTree(dir, { en: locale, hy: locale })

    assert.deepStrictEqual(await list(new FileSearcher({ dir })), [
      ["en", ["common"], path.join(dir, "en", "common.json")],
      ["en", ["pages", "home"], path.join(dir, "en", "pages", "home.json")],
      ["hy", ["common"], path.join(dir, "hy", "common.json")],
      ["hy", ["pages", "home"], path.join(dir, "hy", "pages", "home.json")],
    ])
  })
})

test("FileSearcher ignores files and hidden directories next to the locales", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, {
      "meta.json": "{}",
      ".cache": { "common.json": "{}" },
      en: { "common.json": "{}" },
    })

    assert.deepStrictEqual(await list(new FileSearcher({ dir })), [
      ["en", ["common"], path.join(dir, "en", "common.json")],
    ])
  })
})

test("FileSearcher ignores hidden files and directories inside a locale", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, {
      en: { ".draft.json": "{}", ".cache": { "common.json": "{}" }, "common.json": "{}" },
    })

    assert.deepStrictEqual(await list(new FileSearcher({ dir })), [
      ["en", ["common"], path.join(dir, "en", "common.json")],
    ])
  })
})

test("FileSearcher follows a symbolic link to a locale directory and skips a broken one", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { shared: { en: { "common.json": "{}" } }, messages: {} })
    await symlink(path.join(dir, "shared", "en"), path.join(dir, "messages", "en"))
    await symlink(path.join(dir, "missing"), path.join(dir, "messages", "ru"))
    const messagesDir = path.join(dir, "messages")

    assert.deepStrictEqual(await list(new FileSearcher({ dir: messagesDir })), [
      ["en", ["common"], path.join(messagesDir, "en", "common.json")],
    ])
  })
})

test("FileSearcher rejects a path from find outside the locale directory", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { en: {} })
    const searcher = new FileSearcher({ dir, find: () => ["../common.json"] })

    await assert.rejects(() => searcher.search(), {
      message: `find returned ../common.json, which is outside ${path.join(dir, "en")}`,
    })
  })
})

// Permissions do not stop root, and Windows has none of this kind
const canDenyReading = process.platform !== "win32" && process.getuid?.() !== 0

test("FileSearcher finds an unreadable file, and reading it fails", {
  skip: !canDenyReading,
}, async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { en: { "common.json": "{}" } })
    await chmod(path.join(dir, "en", "common.json"), 0o000)
    const [result] = await new FileSearcher({ dir }).search()

    assert.strictEqual(result?.importPath, path.join(dir, "en", "common.json"))
    await assert.rejects(() => result.fetch(), { code: "EACCES" })
  })
})

test("FileSearcher reads a file only when fetch is called", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { en: { "common.json": "old" } })
    const [result] = await new FileSearcher({ dir }).search()
    await createFileTree(dir, { en: { "common.json": "new" } })

    assert.strictEqual(new TextDecoder().decode(await result?.fetch()), "new")
  })
})

test("FileSearcher calls find with each locale directory and accepts relative paths", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { en: {}, hy: {} })
    const dirs: string[] = []

    const searcher = new FileSearcher({
      dir,
      find: localeDir => {
        dirs.push(localeDir)
        return ["pages/home.json"]
      },
    })

    assert.deepStrictEqual(await list(searcher), [
      ["en", ["pages", "home"], path.join(dir, "en", "pages", "home.json")],
      ["hy", ["pages", "home"], path.join(dir, "hy", "pages", "home.json")],
    ])
    assert.deepStrictEqual(dirs.sort(), [path.join(dir, "en"), path.join(dir, "hy")])
  })
})

test("FileSearcher returns absolute import paths for a relative directory", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { en: { "common.json": "{}" } })
    const searcher = new FileSearcher({ dir: path.relative(process.cwd(), dir) })

    assert.deepStrictEqual(await list(searcher), [
      ["en", ["common"], path.join(dir, "en", "common.json")],
    ])
  })
})

test("FileSearcher rejects when the messages directory does not exist", async () => {
  await withTempDir(async dir => {
    const searcher = new FileSearcher({ dir: path.join(dir, "missing") })
    await assert.rejects(() => searcher.search(), { code: "ENOENT" })
  })
})

test("FileSearcher.byExtensions finds only files with the given extensions", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, {
      en: { "common.json": "{}", "errors.yml": "", pages: { "home.yaml": "" } },
    })
    const searcher = FileSearcher.byExtensions({ dir, extensions: [".yaml", "yml"] })

    assert.deepStrictEqual(await list(searcher), [
      ["en", ["errors"], path.join(dir, "en", "errors.yml")],
      ["en", ["pages", "home"], path.join(dir, "en", "pages", "home.yaml")],
    ])
  })
})

test("FileSearcher stops on an aborted signal, in the search and in fetch", async () => {
  await withTempDir(async dir => {
    await createFileTree(dir, { en: { "common.json": "{}" } })
    const searcher = new FileSearcher({ dir })
    const signal = AbortSignal.abort()

    await assert.rejects(() => searcher.search({ signal }), { name: "AbortError" })

    const [result] = await searcher.search()
    await assert.rejects(() => result!.fetch({ signal }), { name: "AbortError" })
  })
})

// Helpers

/** Lists the results in a stable order, without `fetch`. */
async function list(searcher: Searcher): Promise<[string, string[], string][]> {
  const results = await searcher.search()

  return results
    .map(({ locale, namespace, importPath }): [string, string[], string] => [
      locale,
      namespace,
      importPath,
    ])
    .sort(([, , a], [, , b]) => (a < b ? -1 : 1))
}
