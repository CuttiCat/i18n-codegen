import assert from "node:assert/strict"
import { test } from "node:test"
import { ProxySearcher, type Searcher, type SearchResult } from "#/searching/index.ts"

const result: SearchResult = {
  locale: "en",
  namespace: ["common"],
  importPath: "@acme/messages/en/common.json",
  fetch: async () => new TextEncoder().encode("{}"),
}

test("ProxySearcher forwards the call with its options", async () => {
  const calls: unknown[] = []
  const searcher: Searcher = {
    search: async options => {
      calls.push(options)
      return [result]
    },
  }
  const options = { signal: new AbortController().signal }

  assert.deepStrictEqual(await new ProxySearcher(searcher).search(options), [result])
  assert.deepStrictEqual(calls, [options])
})
