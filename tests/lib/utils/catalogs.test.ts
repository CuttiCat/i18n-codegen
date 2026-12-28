import assert from "node:assert/strict"
import { test } from "node:test"
import type { Parser, SearchResult } from "#/index.ts"
import { compareCatalogIds, parseCatalogs } from "#/utils/index.ts"

test("compareCatalogIds orders by locale, then by namespace in code units", () => {
  const ids = [
    { locale: "ru", namespace: ["common"] },
    { locale: "en", namespace: ["pages", "home"] },
    { locale: "en", namespace: ["Common"] },
    { locale: "en", namespace: ["common"] },
  ]

  assert.deepStrictEqual(ids.toSorted(compareCatalogIds), [
    { locale: "en", namespace: ["Common"] },
    { locale: "en", namespace: ["common"] },
    { locale: "en", namespace: ["pages", "home"] },
    { locale: "ru", namespace: ["common"] },
  ])
  assert.strictEqual(compareCatalogIds(ids[0]!, { locale: "ru", namespace: ["common"] }), 0)
})

test("parseCatalogs parses every file and keeps the failures as problems", async () => {
  const parser: Parser = {
    parse: async bytes => {
      const content = new TextDecoder().decode(bytes)
      if (content === "broken") throw new SyntaxError("Unexpected token")
      return { title: content }
    },
  }
  const results = [
    createResult("en", ["common"], "Hi"),
    createResult("ru", ["common"], "broken"),
    createResult("ru", ["pages", "home"], "Дом"),
  ]

  assert.deepStrictEqual(await parseCatalogs(results, parser), {
    catalogs: [
      {
        locale: "en",
        namespace: ["common"],
        importPath: "/en/common.json",
        messages: { title: "Hi" },
      },
      {
        locale: "ru",
        namespace: ["pages", "home"],
        importPath: "/ru/pages/home.json",
        messages: { title: "Дом" },
      },
    ],
    problems: [{ message: "Unexpected token", locale: "ru", namespace: ["common"] }],
  })
})

test("parseCatalogs rejects on an aborted signal instead of reporting the files", async () => {
  const parser: Parser = { parse: async () => ({}) }
  const results: SearchResult[] = [
    {
      locale: "en",
      namespace: ["common"],
      importPath: "/en/common.json",
      fetch: async ({ signal } = {}) => {
        signal?.throwIfAborted()
        return new TextEncoder().encode("{}")
      },
    },
  ]

  await assert.rejects(() => parseCatalogs(results, parser, { signal: AbortSignal.abort() }), {
    name: "AbortError",
  })
})

// Helpers

function createResult(locale: string, namespace: string[], content: string): SearchResult {
  const importPath = `/${locale}/${namespace.join("/")}.json`
  return { locale, namespace, importPath, fetch: async () => new TextEncoder().encode(content) }
}
