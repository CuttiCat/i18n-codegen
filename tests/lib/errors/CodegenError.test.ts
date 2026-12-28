import assert from "node:assert/strict"
import { test } from "node:test"
import { CodegenError } from "#/errors/index.ts"

test("CodegenError.fromProblems lists the problems and keeps them with the cause", () => {
  const problems = [
    { message: "no messages found", locale: "hy" },
    { message: "missing namespace", locale: "ru", namespace: ["pages", "home"] },
  ]
  const cause = new Error("search failed")
  const error = CodegenError.fromProblems({ problems, cause })

  assert.strictEqual(error.name, "CodegenError")
  assert.strictEqual(error.message, "hy: no messages found\nru, pages.home: missing namespace")
  assert.deepStrictEqual(error.problems, problems)
  assert.strictEqual(error.cause, cause)
})

test("CodegenError.fromProblems falls back to the default message without problems", () => {
  assert.strictEqual(
    CodegenError.fromProblems({ problems: [] }).message,
    "Cannot generate the module"
  )
})

test("CodegenError.default has no problems unless they are given", () => {
  const error = CodegenError.default()

  assert.strictEqual(error.message, "Cannot generate the module")
  assert.deepStrictEqual(error.problems, [])
  assert.strictEqual("cause" in error, false)
})
