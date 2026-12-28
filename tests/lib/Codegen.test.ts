import assert from "node:assert/strict"
import { readdir, readFile, stat, writeFile } from "node:fs/promises"
import path from "node:path"
import { test } from "node:test"
import { pathToFileURL } from "node:url"
import { canAccess, createFileTree, withTempDir } from "@cutticat/fs-extras"
import {
  type CheckOptions,
  Codegen,
  CodegenError,
  FileSearcher,
  formatProblem,
  type Searcher,
} from "#/index.ts"

type Tree = Parameters<typeof createFileTree>[1]

const locale = { "common.json": '{ "title": "Hi" }', pages: { "home.json": '{ "text": "Home" }' } }

test("Codegen.generate writes three files that load the messages", async () => {
  await withProject({ ru: locale, en: locale }, async (codegen, options) => {
    const paths = await codegen.generate(options)

    assert.deepStrictEqual(
      paths,
      ["constants.ts", "types.ts", "loading.ts"].map(name => path.join(options.outDir, name))
    )

    const constants = await importFile(paths[0]!)
    assert.deepStrictEqual(
      { ...constants },
      {
        locales: ["ru", "en"],
        namespaces: ["common", "pages.home"],
      }
    )

    const { loadMessages } = await importFile(paths[2]!)
    assert.deepStrictEqual(await loadMessages("ru"), {
      common: { title: "Hi" },
      pages: { home: { text: "Home" } },
    })
  })
})

test("Codegen.generate exports the default locale when it is given", async () => {
  await withProject({ ru: locale, en: locale }, async (codegen, options) => {
    const [constants] = await codegen.generate({ ...options, defaultLocale: "ru" })
    assert.strictEqual((await importFile(constants!)).defaultLocale, "ru")

    // Without the option the module has no such constant, so the file is out of date
    assert.deepStrictEqual(await codegen.check(options), [
      { message: "out of date, generate it again", file: constants },
    ])
    await assert.rejects(() => codegen.generate({ ...options, defaultLocale: "hy" }), {
      name: "CodegenError",
      message: 'default locale "hy" is not in the list of locales',
    })
  })
})

test("Codegen.generate writes one file with custom names", async () => {
  await withProject({ ru: locale, en: locale }, async (codegen, options) => {
    const paths = await codegen.generate({
      ...options,
      files: Object.fromEntries(Object.keys(Codegen.defaultFiles).map(key => [key, "index.ts"])),
      names: { loadMessages: "load", localeType: "AppLocale", locales: undefined },
    })

    assert.deepStrictEqual(await readdir(options.outDir), ["index.ts"])
    assert.deepStrictEqual(Object.keys(await importFile(paths[0]!)).sort(), [
      "load",
      "locales",
      "namespaces",
    ])
    assert.match(
      await readFile(paths[0]!, "utf8"),
      /export async function load\(locale: AppLocale\): Promise<Messages>/
    )
  })
})

test("Codegen.generate moves the exports named in files and keeps the rest", async () => {
  await withProject({ ru: locale, en: locale }, async (codegen, options) => {
    const paths = await codegen.generate({
      ...options,
      files: { locales: "./types.ts", loadMessages: "server/loading.ts" },
    })

    assert.deepStrictEqual(
      paths,
      ["types.ts", "constants.ts", "server/loading.ts"].map(name => path.join(options.outDir, name))
    )
    assert.match(await readFile(paths[0]!, "utf8"), /export const locales[\s\S]*export type Locale/)
    assert.match(await readFile(paths[2]!, "utf8"), /from "\.\.\/types\.js"/)

    const { loadMessages } = await importFile(paths[2]!)
    assert.deepStrictEqual((await loadMessages("en")).common, { title: "Hi" })
  })
})

test("Codegen.generate gives the same text for any order of search results", async () => {
  await withProject({ ru: locale, en: locale }, async (codegen, options, dir) => {
    const [, , file] = await codegen.generate(options)
    const expected = await readFile(file!, "utf8")

    const searcher = new FileSearcher({ dir: path.join(dir, "messages") })
    const reversed: Searcher = { search: async () => (await searcher.search()).reverse() }
    await new Codegen({ searcher: reversed }).generate(options)

    assert.strictEqual(await readFile(file!, "utf8"), expected)
  })
})

test("Codegen.generate writes only the files that are missing or differ, unless forced", async () => {
  await withProject({ ru: locale, en: locale }, async (codegen, options) => {
    const [constants, types, loading] = await codegen.generate(options)
    const { mtimeMs } = await stat(types!)

    await writeFile(constants!, "changed")
    assert.deepStrictEqual(await codegen.generate(options), [constants])
    assert.deepStrictEqual(await codegen.generate(options), [])
    assert.strictEqual((await stat(types!)).mtimeMs, mtimeMs)

    assert.deepStrictEqual(await codegen.generate({ ...options, force: true }), [
      constants,
      types,
      loading,
    ])
  })
})

test("Codegen.generate lists every structural problem and writes nothing", async () => {
  const messages = {
    ru: { "common.json": "{", "extra.json": "{}" },
    en: {
      "common.json": "{}",
      "pages.json": "{}",
      pages: { "home.v2.json": "{}", "a.json": "{}" },
    },
    de: locale,
  }

  await withProject(messages, async (codegen, options) => {
    const error = await codegen
      .generate({ ...options, locales: ["ru", "en", "hy", "ru"] })
      .catch(reason => reason)

    assert.ok(error instanceof CodegenError)
    for (const line of [
      "ru: locale is listed more than once",
      "hy: no messages found",
      "de: locale is not in the list of locales",
      "ru, pages: missing namespace",
      "ru, extra: extra namespace",
      'en, pages: namespace has both messages and nested "pages.a"',
      'en, pages.home.v2: rename "home.v2": only letters, digits, "_" and "-" are allowed',
    ]) {
      assert.ok(error.message.split("\n").includes(line), `No "${line}" in:\n${error.message}`)
    }
    assert.match(error.message, /^ru, common: .*JSON/m)
    assert.strictEqual(await canAccess(options.outDir), false)
  })
})

test("Codegen.generate rejects a namespace found twice and an unknown source locale", async () => {
  const messages = { ru: { "a.json": "{}", "a.yaml": "{}" } }

  await withProject(messages, async (_, options, dir) => {
    const searcher = FileSearcher.byExtensions({
      dir: path.join(dir, "messages"),
      extensions: [".json", ".yaml"],
    })

    await assert.rejects(
      () => new Codegen({ searcher }).generate({ ...options, locales: ["ru"] }),
      {
        name: "CodegenError",
        message: [
          'source locale "en" is not in the list of locales',
          "ru, a: namespace is found more than once",
        ].join("\n"),
      }
    )
  })
})

test("Codegen rejects a name that cannot be declared before the search", async () => {
  const codegen = new Codegen({ searcher: new FileSearcher({ dir: "/does/not/exist" }) })
  const options = { locales: ["en"], sourceLocale: "en", outDir: "/app/generated" }

  for (const name of ["my-locales", "default", "string", "keyof"]) {
    const error = { name: "RangeError", message: `"${name}" cannot be the name of an export` }

    await assert.rejects(() => codegen.generate({ ...options, names: { localeType: name } }), error)
    await assert.rejects(() => codegen.check({ ...options, names: { localeType: name } }), error)
  }
})

test("Codegen.generate writes nothing when the linker rejects the files", async () => {
  await withProject({ ru: locale, en: locale }, async (codegen, options) => {
    await assert.rejects(
      () => codegen.generate({ ...options, names: { localeType: "Messages" } }),
      { message: 'Two declarations are named "Messages"' }
    )
    await assert.rejects(
      () => codegen.generate({ ...options, files: { loadMessages: "loading.js" } }),
      { message: `${path.join(options.outDir, "loading.js")} must be a .ts or .mts module` }
    )
    assert.strictEqual(await canAccess(options.outDir), false)
  })
})

test("Codegen.generate puts a file outside outDir and imports it from there", async () => {
  await withProject({ ru: locale, en: locale }, async (codegen, options) => {
    const files = { localeType: "../shared/locale.ts" }
    const paths = await codegen.generate({ ...options, files })

    assert.ok(paths.includes(path.resolve(options.outDir, files.localeType)))
    assert.match(
      await readFile(path.join(options.outDir, "loading.ts"), "utf8"),
      /^import type \{ Locale \} from "\.\.\/shared\/locale\.js"$/m
    )
  })
})

test("Codegen.check reports a locale that is not listed once, without its namespaces", async () => {
  await withProject(
    { ru: locale, en: locale, en_US: { "other.json": "{}" } },
    async (codegen, options) => {
      assert.deepStrictEqual((await codegen.check(options)).map(formatProblem), [
        "en_US: locale is not in the list of locales",
      ])
    }
  )
})

test("Codegen.generate does not stop at a missing key", async () => {
  const messages = { ru: { "common.json": "{}" }, en: { "common.json": '{ "title": "Hi" }' } }

  await withProject(messages, async (codegen, options) => {
    assert.strictEqual((await codegen.generate(options)).length, 3)
    assert.deepStrictEqual((await codegen.check(options)).map(formatProblem), [
      "ru, common, title: missing key",
    ])
  })
})

test("Codegen.check finds missing and changed files and writes nothing", async () => {
  await withProject({ ru: locale, en: locale }, async (codegen, options) => {
    assert.strictEqual((await codegen.check(options)).length, 3)
    assert.strictEqual(await canAccess(options.outDir), false)

    const [constants] = await codegen.generate(options)
    assert.deepStrictEqual(await codegen.check(options), [])

    await writeFile(constants!, "changed")
    assert.deepStrictEqual((await codegen.check(options)).map(formatProblem), [
      `${constants}: out of date, generate it again`,
    ])
  })
})

test("Codegen.check reports only structural problems until they are fixed", async () => {
  const messages = {
    ru: { "common.json": "{}" },
    en: { "common.json": '{ "title": "Hi" }', "errors.json": "{}" },
  }

  await withProject(messages, async (codegen, options) => {
    assert.deepStrictEqual((await codegen.check(options)).map(formatProblem), [
      "ru, errors: missing namespace",
    ])
  })
})

test("Codegen stops on an aborted signal in both commands and writes nothing", async () => {
  await withProject({ ru: locale, en: locale }, async (codegen, options) => {
    const signal = AbortSignal.abort()

    await assert.rejects(() => codegen.generate({ ...options, signal }), { name: "AbortError" })
    await assert.rejects(() => codegen.check({ ...options, signal }), { name: "AbortError" })
    assert.strictEqual(await canAccess(options.outDir), false)
  })
})

// Helpers

/** Creates a temporary project with messages in `messages/` and runs a callback in it. */
async function withProject(
  messages: Tree,
  run: (codegen: Codegen, options: CheckOptions, dir: string) => Promise<void>
): Promise<void> {
  await withTempDir(async dir => {
    await createFileTree(dir, { "package.json": '{ "type": "module" }', messages })
    const codegen = new Codegen({ searcher: new FileSearcher({ dir: path.join(dir, "messages") }) })

    await run(
      codegen,
      { locales: ["ru", "en"], sourceLocale: "en", outDir: path.join(dir, "generated") },
      dir
    )
  })
}

// biome-ignore lint/suspicious/noExplicitAny: the module does not exist until the test runs
async function importFile(file: string): Promise<any> {
  return import(pathToFileURL(file).href)
}
