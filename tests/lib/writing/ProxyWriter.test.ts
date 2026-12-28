import assert from "node:assert/strict"
import { test } from "node:test"
import type { GeneratedFile } from "#/types.ts"
import { ProxyWriter, type Writer } from "#/writing/index.ts"

test("ProxyWriter forwards every call with its options", async () => {
  const calls: unknown[] = []
  const writer: Writer = {
    write: async (files, options) => void calls.push(["write", files, options]),
    findOutdated: async (files, options) => {
      calls.push(["findOutdated", files, options])
      return files.map(({ path }) => path)
    },
  }
  const proxy = new ProxyWriter(writer)
  const files: GeneratedFile[] = [{ path: "/app/a.ts", content: "a" }]
  const options = { signal: new AbortController().signal }

  await proxy.write(files, options)

  assert.deepStrictEqual(await proxy.findOutdated(files, options), ["/app/a.ts"])
  assert.deepStrictEqual(calls, [
    ["write", files, options],
    ["findOutdated", files, options],
  ])
})
