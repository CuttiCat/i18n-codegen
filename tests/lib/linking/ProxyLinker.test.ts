import assert from "node:assert/strict"
import { test } from "node:test"
import { type Linker, ProxyLinker } from "#/linking/index.ts"

const linker: Linker = {
  link: files =>
    files.map(({ path, declarations }) => ({ path, content: `${declarations.length}` })),
}

test("ProxyLinker forwards the call", () => {
  assert.deepStrictEqual(new ProxyLinker(linker).link([{ path: "/app/a.ts", declarations: [] }]), [
    { path: "/app/a.ts", content: "0" },
  ])
})
