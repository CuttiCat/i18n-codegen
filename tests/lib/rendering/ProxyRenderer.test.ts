import assert from "node:assert/strict"
import { test } from "node:test"
import type { DeepReadonly } from "@cutticat/types"
import { ProxyRenderer, type Renderer, type RenderLocalesOptions } from "#/rendering/index.ts"
import type { Declaration } from "#/types.ts"

/** Every method returns a declaration named after itself and the requested name. */
const renderer: Renderer = {
  renderLocales: ({ name }) => createDeclaration(`renderLocales ${name}`),
  renderDefaultLocale: ({ name }) => createDeclaration(`renderDefaultLocale ${name}`),
  renderNamespaces: ({ name }) => createDeclaration(`renderNamespaces ${name}`),
  renderLocaleType: ({ name }) => createDeclaration(`renderLocaleType ${name}`),
  renderNamespaceType: ({ name }) => createDeclaration(`renderNamespaceType ${name}`),
  renderMessagesType: ({ name }) => createDeclaration(`renderMessagesType ${name}`),
  renderLoadMessages: ({ name }) => createDeclaration(`renderLoadMessages ${name}`),
}

test("ProxyRenderer forwards every call", () => {
  assert.deepStrictEqual(renderNames(new ProxyRenderer(renderer)), [
    "renderLocales a",
    "renderNamespaces b",
    "renderLocaleType c",
    "renderNamespaceType d",
    "renderMessagesType e",
    "renderLoadMessages f",
    "renderDefaultLocale g",
  ])
})

test("ProxyRenderer lets a subclass change one method", () => {
  class CustomRenderer extends ProxyRenderer {
    override renderLocales(options: DeepReadonly<RenderLocalesOptions>): Declaration {
      return { ...super.renderLocales(options), name: "custom" }
    }
  }

  assert.deepStrictEqual(renderNames(new CustomRenderer(renderer)).slice(0, 2), [
    "custom",
    "renderNamespaces b",
  ])
})

// Helpers

function renderNames(renderer: Renderer): string[] {
  return [
    renderer.renderLocales({ name: "a", locales: ["en"] }),
    renderer.renderNamespaces({ name: "b", namespaces: [["common"]] }),
    renderer.renderLocaleType({ name: "c", locales: ["en"] }),
    renderer.renderNamespaceType({ name: "d", namespaces: [["common"]] }),
    renderer.renderMessagesType({ name: "e", catalogs: [] }),
    renderer.renderLoadMessages({
      name: "f",
      localeTypeName: "Locale",
      messagesTypeName: "Messages",
      catalogs: [],
    }),
    renderer.renderDefaultLocale({ name: "g", locale: "en" }),
  ].map(({ name }) => name)
}

function createDeclaration(name: string): Declaration {
  return { name, dependencies: [], toCode: () => "" }
}
