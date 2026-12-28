import assert from "node:assert/strict"
import { test } from "node:test"
import type { Catalog } from "#/types.ts"
import { formatProblem } from "#/utils/index.ts"
import { KeyValidator } from "#/validation/index.ts"

const validator = new KeyValidator()
const sourceLocale = "en"

test("KeyValidator reports missing and extra keys of translations", async () => {
  const problems = await validator.validate({
    catalogs: [
      createCatalog("en", { title: "Hi", form: { submit: "Send", cancel: "Cancel" } }),
      createCatalog("ru", { title: "Привет", form: { submit: "Отправить", "re-set": "Сброс" } }),
      createCatalog("hy", { title: "Բարև", form: { submit: "Ուղարկել", cancel: "Չեղարկել" } }),
    ],
    sourceLocale,
  })

  const place = { locale: "ru", namespace: ["common"] }
  assert.deepStrictEqual(problems, [
    { message: "missing key", ...place, key: ["form", "cancel"] },
    { message: "extra key", ...place, key: ["form", "re-set"] },
  ])
})

test("KeyValidator reports a message in place of a group", async () => {
  const problems = await validator.validate({
    catalogs: [
      createCatalog("en", { form: { submit: "Send" } }),
      createCatalog("ru", { form: "Форма" }),
    ],
    sourceLocale,
  })

  assert.deepStrictEqual(
    problems.map(({ message, key }) => [message, key]),
    [
      ["missing key", ["form", "submit"]],
      ["extra key", ["form"]],
    ]
  )
})

test("KeyValidator wants the plural forms of every language when asked", async () => {
  const catalogs = [
    createCatalog("en", { items_one: "item", items_other: "items", users_one: "user" }),
    createCatalog("ru", {
      items_one: "товар",
      items_few: "товара",
      items_many: "товаров",
      items_other: "товара",
    }),
  ]
  const pluralValidator = new KeyValidator({ pluralSuffixes: true })

  assert.deepStrictEqual(
    (await pluralValidator.validate({ catalogs, sourceLocale })).map(formatProblem),
    [
      "en, common, users_other: missing key",
      "ru, common, users_one: missing key",
      "ru, common, users_few: missing key",
      "ru, common, users_many: missing key",
      "ru, common, users_other: missing key",
    ]
  )
  assert.deepStrictEqual(
    (await validator.validate({ catalogs, sourceLocale })).map(formatProblem),
    [
      "ru, common, users_one: missing key",
      "ru, common, items_few: extra key",
      "ru, common, items_many: extra key",
    ]
  )
})

test("KeyValidator lists the problems of one locale together", async () => {
  const problems = await validator.validate({
    catalogs: [
      createCatalog("en", { a: "" }, "common"),
      createCatalog("en", { b: "" }, "home"),
      createCatalog("hy", {}, "common"),
      createCatalog("hy", {}, "home"),
      createCatalog("ru", {}, "common"),
      createCatalog("ru", {}, "home"),
    ],
    sourceLocale,
  })

  assert.deepStrictEqual(problems.map(formatProblem), [
    "hy, common, a: missing key",
    "hy, home, b: missing key",
    "ru, common, a: missing key",
    "ru, home, b: missing key",
  ])
})

test("KeyValidator rejects when the source locale lacks a namespace", async () => {
  const catalogs = [
    createCatalog("en", { a: "" }, "common"),
    createCatalog("ru", { a: "" }, "common"),
    createCatalog("ru", { b: "" }, "home"),
  ]

  await assert.rejects(() => validator.validate({ catalogs, sourceLocale }), {
    name: "RangeError",
    message: 'sourceLocale must have every namespace, "en" lacks "home"',
  })
})

test("KeyValidator rejects a locale without plural rules only when it needs them", async () => {
  const pluralValidator = new KeyValidator({ pluralSuffixes: true })
  const plural = { items_one: "", items_other: "" }
  const catalogs = [createCatalog("en", plural), createCatalog("tlh", plural)]
  const plain = [createCatalog("en", { a: "" }), createCatalog("tlh", { a: "" })]

  await assert.rejects(() => pluralValidator.validate({ catalogs, sourceLocale }), {
    name: "RangeError",
    message: /"tlh"/,
  })
  assert.deepStrictEqual(await pluralValidator.validate({ catalogs: plain, sourceLocale }), [])
})

// Helpers

function createCatalog(
  locale: string,
  messages: Catalog["messages"],
  name: string = "common"
): Catalog {
  return { locale, namespace: [name], importPath: `/${locale}/${name}.json`, messages }
}
