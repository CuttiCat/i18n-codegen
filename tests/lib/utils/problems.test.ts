import assert from "node:assert/strict"
import { test } from "node:test"
import type { CatalogId } from "#/types.ts"
import { findLocaleProblems, findNamespaceProblems, formatProblem } from "#/utils/index.ts"

test("formatProblem puts the known parts of the place before the message", () => {
  assert.strictEqual(
    formatProblem({
      message: "missing key",
      locale: "ru",
      namespace: ["pages", "home"],
      key: ["form", "max-length"],
    }),
    'ru, pages.home, form["max-length"]: missing key'
  )
  assert.strictEqual(formatProblem({ message: "no messages", locale: "ru" }), "ru: no messages")
  assert.strictEqual(
    formatProblem({ message: "out of date", file: "/app/types.ts" }),
    "/app/types.ts: out of date"
  )
  assert.strictEqual(formatProblem({ message: "out of date" }), "out of date")
  assert.strictEqual(formatProblem({ message: "empty", locale: "ru", namespace: [] }), "ru: empty")
})

test("formatProblem puts a message of several lines below the place", () => {
  assert.strictEqual(
    formatProblem({ message: "first\nsecond", locale: "ru", namespace: ["common"] }),
    "ru, common:\n  first\n  second"
  )
})

test("findLocaleProblems compares the found locales with the expected ones", () => {
  const catalogs = [createId("ru", "common"), createId("de", "common")]

  assert.deepStrictEqual(
    findLocaleProblems(catalogs, { locales: ["ru", "en", "ru", "en"], sourceLocale: "hy" }),
    [
      { message: 'source locale "hy" is not in the list of locales' },
      { message: "locale is listed more than once", locale: "ru" },
      { message: "locale is listed more than once", locale: "en" },
      { message: "no messages found", locale: "en" },
      { message: "locale is not in the list of locales", locale: "de" },
    ]
  )
  assert.deepStrictEqual(
    findLocaleProblems(catalogs, { locales: ["de", "ru"], sourceLocale: "ru" }),
    []
  )
})

test("findLocaleProblems reports a tag that is not canonical with the canonical one", () => {
  const catalogs = ["pt-br", "EN", "iw", "zh-Hant"].map(locale => createId(locale, "common"))

  assert.deepStrictEqual(
    findLocaleProblems(catalogs, { locales: ["pt-br", "EN", "iw", "zh-Hant"], sourceLocale: "EN" }),
    [
      { message: 'locale is not canonical, use "pt-BR"', locale: "pt-br" },
      { message: 'locale is not canonical, use "en"', locale: "EN" },
      { message: 'locale is not canonical, use "he"', locale: "iw" },
    ]
  )
})

test("findLocaleProblems reports a locale that is not a BCP 47 tag", () => {
  const catalogs = [createId("en_US", "common"), createId("ru", "common")]

  assert.deepStrictEqual(
    findLocaleProblems(catalogs, { locales: ["en_US", "ru", "en_US"], sourceLocale: "ru" }),
    [
      { message: "locale is not a BCP 47 tag", locale: "en_US" },
      { message: "locale is listed more than once", locale: "en_US" },
    ]
  )
})

test("findLocaleProblems keeps the problems of one locale together", () => {
  assert.deepStrictEqual(
    findLocaleProblems([], { locales: ["en_US", "pt-br"], sourceLocale: "en_US" }).map(
      formatProblem
    ),
    [
      "en_US: locale is not a BCP 47 tag",
      "en_US: no messages found",
      'pt-br: locale is not canonical, use "pt-BR"',
      "pt-br: no messages found",
    ]
  )
})

test("findNamespaceProblems reports names that cannot become properties", () => {
  const catalogs = [
    createId("en", "pages"),
    createId("en", "pages.about"),
    createId("en", "common"),
    createId("en", "common"),
    { locale: "en", namespace: ["blog", "post.v2"] },
    { locale: "en", namespace: [] },
    { locale: "en", namespace: ["blog", "__proto__"] },
  ]

  assert.deepStrictEqual(findNamespaceProblems(catalogs, { sourceLocale: "en" }), [
    {
      message: 'namespace has both messages and nested "pages.about"',
      locale: "en",
      namespace: ["pages"],
    },
    { message: "namespace is found more than once", locale: "en", namespace: ["common"] },
    {
      message: 'rename "post.v2": only letters, digits, "_" and "-" are allowed',
      locale: "en",
      namespace: ["blog", "post.v2"],
    },
    { message: "namespace is empty", locale: "en", namespace: [] },
    {
      message: 'rename "__proto__": it sets the prototype',
      locale: "en",
      namespace: ["blog", "__proto__"],
    },
  ])
})

test("findNamespaceProblems compares the namespaces of every locale with the source one", () => {
  const catalogs = [
    createId("en", "common"),
    createId("en", "pages.home"),
    createId("ru", "common"),
    createId("ru", "errors"),
    createId("hy", "common"),
    createId("hy", "pages.home"),
  ]

  assert.deepStrictEqual(findNamespaceProblems(catalogs, { sourceLocale: "en" }), [
    { message: "missing namespace", locale: "ru", namespace: ["pages", "home"] },
    { message: "extra namespace", locale: "ru", namespace: ["errors"] },
  ])
  assert.deepStrictEqual(findNamespaceProblems(catalogs, { sourceLocale: "de" }), [])
})

// Helpers

function createId(locale: string, name: string): CatalogId {
  return { locale, namespace: name.split(".") }
}
