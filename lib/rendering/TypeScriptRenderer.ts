import { compareCodeUnits, doubleQuote, jsPropertyName } from "@cutticat/text"
import type { DeepReadonly } from "@cutticat/types"
import type { Declaration } from "../types.ts"
import type {
  RenderDefaultLocaleOptions,
  Renderer,
  RenderLoadMessagesOptions,
  RenderLocalesOptions,
  RenderMessagesTypeOptions,
  RenderNamespacesOptions,
} from "./Renderer.ts"

/**
 * Renders TypeScript that imports the messages as JSON modules.
 *
 * Types come from the JSON files themselves, so a changed message needs no new generation. The
 * loader imports them with import attributes, so the project needs `resolveJsonModule` and the
 * `module` option set to `node16` or later, `esnext` or `preserve`.
 */
export class TypeScriptRenderer implements Renderer {
  // Methods

  /** @inheritdoc */
  renderLocales({ name, locales }: DeepReadonly<RenderLocalesOptions>): Declaration {
    return {
      name,
      dependencies: [],
      toCode: () =>
        [
          "/** Supported locales. */",
          `export const ${name} = [${locales.map(doubleQuote).join(", ")}] as const`,
        ].join("\n"),
    }
  }

  /** @inheritdoc */
  renderDefaultLocale({ name, locale }: DeepReadonly<RenderDefaultLocaleOptions>): Declaration {
    return {
      name,
      dependencies: [],
      toCode: () =>
        [
          "/** Default locale. */",
          // `as const` keeps the literal type in objects and `let` too
          `export const ${name} = ${doubleQuote(locale)} as const`,
        ].join("\n"),
    }
  }

  /** @inheritdoc */
  renderNamespaces({ name, namespaces }: DeepReadonly<RenderNamespacesOptions>): Declaration {
    return {
      name,
      dependencies: [],
      toCode: () =>
        [
          "/** Message namespaces. */",
          `export const ${name} = [`,
          ...namespaces.map(namespace => `  ${doubleQuote(namespace.join("."))},`),
          "] as const",
        ].join("\n"),
    }
  }

  /** @inheritdoc */
  renderLocaleType({ name, locales }: DeepReadonly<RenderLocalesOptions>): Declaration {
    return {
      name,
      dependencies: [],
      toCode: () =>
        [
          "/** Supported locale. */",
          `export type ${name} = ${locales.map(doubleQuote).join(" | ")}`,
        ].join("\n"),
    }
  }

  /** @inheritdoc */
  renderNamespaceType({ name, namespaces }: DeepReadonly<RenderNamespacesOptions>): Declaration {
    return {
      name,
      dependencies: [],
      toCode: () =>
        [
          "/** Message namespace. */",
          `export type ${name} =`,
          ...namespaces.map(namespace => `  | ${doubleQuote(namespace.join("."))}`),
        ].join("\n"),
    }
  }

  /** @inheritdoc */
  renderMessagesType({ name, catalogs }: DeepReadonly<RenderMessagesTypeOptions>): Declaration {
    return {
      name,
      dependencies: [],
      toCode: resolveImport => {
        const leaves = catalogs.map(({ namespace, importPath }) => ({
          path: namespace,
          code: `typeof import(${doubleQuote(resolveImport(importPath))})`,
        }))

        return [
          "/** All messages of a locale, nested by namespace. */",
          `export type ${name} = ${renderTree(leaves)}`,
        ].join("\n")
      },
    }
  }

  /** @inheritdoc */
  renderLoadMessages({
    name,
    localeTypeName,
    messagesTypeName,
    catalogs,
  }: DeepReadonly<RenderLoadMessagesOptions>): Declaration {
    // The code addresses modules by index, so every locale needs the same order
    const sortedCatalogs = catalogs.toSorted((a, b) =>
      compareCodeUnits(a.namespace.join("."), b.namespace.join("."))
    )
    const catalogsByLocale = Map.groupBy(sortedCatalogs, ({ locale }) => locale)
    const [firstLocaleCatalogs = []] = catalogsByLocale.values()

    return {
      name,
      dependencies: [localeTypeName, messagesTypeName],
      toCode: resolveImport => {
        const loaders = Array.from(catalogsByLocale).flatMap(([locale, localeCatalogs]) => [
          `    ${jsPropertyName(locale)}: () =>`,
          "      Promise.all([",
          ...localeCatalogs.map(({ importPath }) => {
            const specifier = doubleQuote(resolveImport(importPath))
            return `        import(${specifier}, { with: { type: "json" } }),`
          }),
          "      ]),",
        ])
        const leaves = firstLocaleCatalogs.map(({ namespace }, index) => ({
          path: namespace,
          code: `modules[${index}].default`,
        }))

        return [
          "/**",
          " * Loads all messages of a locale.",
          " *",
          " * @param locale - Locale to load.",
          " * @returns Messages nested by namespace.",
          " * @throws {RangeError} When the locale is not supported, such as an unchecked one from a URL.",
          " */",
          `export async function ${name}(locale: ${localeTypeName}): Promise<${messagesTypeName}> {`,
          "  const loaders = {",
          ...loaders,
          "  }",
          // `loaders.constructor` is `Object`, so `in` would let such a locale through
          // biome-ignore lint/suspicious/noTemplateCurlyInString: a template of the generated code
          "  if (!Object.hasOwn(loaders, locale)) throw new RangeError(`Unknown locale: ${locale}`)",
          "  const modules = await loaders[locale]()",
          "",
          // Without the cast an incomplete translation would not compile
          `  return ${renderTree(leaves, "  ")} as ${messagesTypeName}`,
          "}",
        ].join("\n")
      },
    }
  }
}

// Helpers

/** Code to place at a path of a nested object. */
type Leaf = {
  path: string[]
  code: string
}

/**
 * Renders nested properties in braces; works for both object types and object literals.
 *
 * No path may be the beginning of another one: a namespace that is both a file and a folder would
 * silently lose messages. The caller checks it.
 */
function renderTree(leaves: DeepReadonly<Leaf[]>, indent = ""): string {
  // The caller rejects an empty path
  const leavesByKey = Map.groupBy(leaves, ({ path }) => path[0] ?? "")
  const properties = Array.from(leavesByKey, ([key, group]) => {
    const leaf = group.find(({ path }) => path.length === 1)
    const value =
      leaf == null
        ? renderTree(
            group.map(({ path, code }) => ({ path: path.slice(1), code })),
            `${indent}  `
          )
        : leaf.code

    return `${indent}  ${jsPropertyName(key)}: ${value},`
  })

  return ["{", ...properties, `${indent}}`].join("\n")
}
