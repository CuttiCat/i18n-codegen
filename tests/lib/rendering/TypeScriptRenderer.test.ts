import assert from "node:assert/strict"
import { execFile } from "node:child_process"
import path from "node:path"
import { test } from "node:test"
import { pathToFileURL } from "node:url"
import { promisify } from "node:util"
import { createFileTree, withTempDir } from "@cutticat/fs-extras"
import { type CatalogRef, type Declaration, TypeScriptRenderer } from "#/index.ts"

const run = promisify(execFile)
const tscPath = path.resolve("node_modules/typescript/bin/tsc")

const renderer = new TypeScriptRenderer()

test("TypeScriptRenderer renders locales in the given order", () => {
  const declaration = renderer.renderLocales({ name: "locales", locales: ["hy", "en"] })

  assertDeclaration(declaration, {
    name: "locales",
    dependencies: [],
    code: ["/** Supported locales. */", 'export const locales = ["hy", "en"] as const'],
  })
})

test("TypeScriptRenderer renders the default locale as a literal", () => {
  assertDeclaration(renderer.renderDefaultLocale({ name: "fallback", locale: "hy" }), {
    name: "fallback",
    dependencies: [],
    code: ["/** Default locale. */", 'export const fallback = "hy" as const'],
  })
})

test("TypeScriptRenderer renders namespaces joined with dots", () => {
  const declaration = renderer.renderNamespaces({
    name: "namespaces",
    namespaces: [["common"], ["pages", "not-found"]],
  })

  assertDeclaration(declaration, {
    name: "namespaces",
    dependencies: [],
    code: [
      "/** Message namespaces. */",
      "export const namespaces = [",
      '  "common",',
      '  "pages.not-found",',
      "] as const",
    ],
  })
})

test("TypeScriptRenderer renders locale and namespace types as unions", () => {
  assertDeclaration(renderer.renderLocaleType({ name: "AppLocale", locales: ["hy", "pt-BR"] }), {
    name: "AppLocale",
    dependencies: [],
    code: ["/** Supported locale. */", 'export type AppLocale = "hy" | "pt-BR"'],
  })
  assertDeclaration(
    renderer.renderNamespaceType({ name: "Scope", namespaces: [["common"], ["pages", "home"]] }),
    {
      name: "Scope",
      dependencies: [],
      code: [
        "/** Message namespace. */",
        "export type Scope =",
        '  | "common"',
        '  | "pages.home"',
      ],
    }
  )
})

test("TypeScriptRenderer nests the messages type and resolves imports", () => {
  const declaration = renderer.renderMessagesType({
    name: "Messages",
    catalogs: [
      createCatalogRef("hy", ["common"]),
      createCatalogRef("hy", ["pages", "home"]),
      createCatalogRef("hy", ["pages", "not-found"]),
    ],
  })

  assertDeclaration(declaration, {
    name: "Messages",
    dependencies: [],
    code: [
      "/** All messages of a locale, nested by namespace. */",
      "export type Messages = {",
      '  common: typeof import("../messages/hy/common.json"),',
      "  pages: {",
      '    home: typeof import("../messages/hy/pages/home.json"),',
      '    "not-found": typeof import("../messages/hy/pages/not-found.json"),',
      "  },",
      "}",
    ],
  })
})

test("TypeScriptRenderer renders a loader with explicit imports of every locale", () => {
  const declaration = renderer.renderLoadMessages({
    name: "loadMessages",
    localeTypeName: "Locale",
    messagesTypeName: "Messages",
    catalogs: ["hy", "pt-BR"].flatMap(locale => [
      createCatalogRef(locale, ["common"]),
      createCatalogRef(locale, ["pages", "home"]),
    ]),
  })

  assertDeclaration(declaration, {
    name: "loadMessages",
    dependencies: ["Locale", "Messages"],
    code: [
      "/**",
      " * Loads all messages of a locale.",
      " *",
      " * @param locale - Locale to load.",
      " * @returns Messages nested by namespace.",
      " * @throws {RangeError} When the locale is not supported, such as an unchecked one from a URL.",
      " */",
      "export async function loadMessages(locale: Locale): Promise<Messages> {",
      "  const loaders = {",
      "    hy: () =>",
      "      Promise.all([",
      '        import("../messages/hy/common.json", { with: { type: "json" } }),',
      '        import("../messages/hy/pages/home.json", { with: { type: "json" } }),',
      "      ]),",
      '    "pt-BR": () =>',
      "      Promise.all([",
      '        import("../messages/pt-BR/common.json", { with: { type: "json" } }),',
      '        import("../messages/pt-BR/pages/home.json", { with: { type: "json" } }),',
      "      ]),",
      "  }",
      // biome-ignore lint/suspicious/noTemplateCurlyInString: a template of the generated code
      "  if (!Object.hasOwn(loaders, locale)) throw new RangeError(`Unknown locale: ${locale}`)",
      "  const modules = await loaders[locale]()",
      "",
      "  return {",
      "    common: modules[0].default,",
      "    pages: {",
      "      home: modules[1].default,",
      "    },",
      "  } as Messages",
      "}",
    ],
  })
})

test("TypeScriptRenderer renders the same loader for any order of namespaces", () => {
  const render = (...catalogs: CatalogRef[]) =>
    toCode(
      renderer.renderLoadMessages({
        name: "loadMessages",
        localeTypeName: "Locale",
        messagesTypeName: "Messages",
        catalogs,
      })
    )
  const [hyCommon, hyHome, enCommon, enHome] = ["hy", "en"].flatMap(locale => [
    createCatalogRef(locale, ["common"]),
    createCatalogRef(locale, ["pages", "home"]),
  ]) as [CatalogRef, CatalogRef, CatalogRef, CatalogRef]

  assert.strictEqual(
    render(hyHome, hyCommon, enCommon, enHome),
    render(hyCommon, hyHome, enCommon, enHome)
  )
})

test("TypeScriptRenderer renders code that compiles with an incomplete translation", async () => {
  const namespaces = [["common"], ["pages", "not-found"]]
  const locales = ["hy", "pt-BR"]
  const catalogs = locales.flatMap(locale =>
    namespaces.map(namespace => createCatalogRef(locale, namespace))
  )
  const declarations = [
    renderer.renderLocales({ name: "locales", locales }),
    renderer.renderNamespaces({ name: "namespaces", namespaces }),
    renderer.renderLocaleType({ name: "Locale", locales }),
    renderer.renderNamespaceType({ name: "Namespace", namespaces }),
    renderer.renderMessagesType({
      name: "Messages",
      catalogs: catalogs.filter(({ locale }) => locale === "hy"),
    }),
    renderer.renderLoadMessages({
      name: "loadMessages",
      localeTypeName: "Locale",
      messagesTypeName: "Messages",
      catalogs,
    }),
  ]

  await withTempDir(async dir => {
    const createMessages = (locale: string) => ({
      "common.json": JSON.stringify({
        title: `common ${locale}`,
        ...(locale === "hy" ? { text: "only in the source locale" } : {}),
      }),
      pages: { "not-found.json": JSON.stringify({ title: `404 ${locale}` }) },
    })

    await createFileTree(dir, {
      "package.json": '{ "type": "module" }',
      "tsconfig.json": JSON.stringify({
        compilerOptions: {
          module: "nodenext",
          target: "es2025",
          noEmit: true,
          strict: true,
          noUncheckedIndexedAccess: true,
        },
        include: ["generated", "usage.ts"],
      }),
      messages: { hy: createMessages("hy"), "pt-BR": createMessages("pt-BR") },
      generated: { "index.ts": declarations.map(toCode).join("\n\n") },
      "usage.ts": [
        'import { type Locale, loadMessages, locales, type Namespace } from "./generated/index.js"',
        "export const supported: readonly Locale[] = locales",
        'export const locale: Locale = "pt-BR"',
        'export const namespace: Namespace = "pages.not-found"',
        "const messages = await loadMessages(locale)",
        'export const title: string = messages.pages["not-found"].title',
        "// @ts-expect-error the key does not exist",
        "messages.common.missing",
        "// @ts-expect-error the locale does not exist",
        'await loadMessages("ru")',
      ].join("\n"),
    })

    await run(process.execPath, [tscPath, "--project", dir]).catch(error => {
      assert.fail(`tsc failed:\n${error.stdout}`)
    })

    const generated = await import(pathToFileURL(path.join(dir, "generated", "index.ts")).href)
    assert.deepStrictEqual(await generated.loadMessages("pt-BR"), {
      common: { title: "common pt-BR" },
      pages: { "not-found": { title: "404 pt-BR" } },
    })
    await assert.rejects(generated.loadMessages("constructor"), {
      name: "RangeError",
      message: "Unknown locale: constructor",
    })
  })
})

// Helpers

function createCatalogRef(locale: string, namespace: string[]): CatalogRef {
  const importPath = `/app/messages/${locale}/${namespace.join("/")}.json`
  return { locale, namespace, importPath }
}

/** Renders the code as if it went to `/app/generated/`. */
function toCode(declaration: Readonly<Declaration>): string {
  return declaration.toCode(importPath => importPath.replace("/app/", "../"))
}

function assertDeclaration(
  declaration: Readonly<Declaration>,
  expected: Readonly<{ name: string; dependencies: string[]; code: string[] }>
): void {
  const { name, dependencies } = declaration
  assert.deepStrictEqual({ name, dependencies, code: toCode(declaration).split("\n") }, expected)
}
