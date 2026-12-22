import { normalizeLocaleTag } from "@cutticat/i18n"
import { formatPropertyPath } from "@cutticat/properties"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import type { CatalogId, Problem } from "../types.ts"

/**
 * Formats a problem for people: `ru, pages.home, form.submit: missing key`.
 *
 * @param problem - Problem to format.
 * @returns The place and the message; a message of several lines goes below the place.
 */
export function formatProblem({
  message,
  file,
  locale,
  namespace,
  key,
}: DeepReadonly<Problem>): string {
  const place = [file, locale, namespace?.join("."), key && formatPropertyPath(key)]
    .filter(Boolean)
    .join(", ")
  if (place === "") return message

  return message.includes("\n")
    ? `${place}:\n  ${message.replaceAll("\n", "\n  ")}`
    : `${place}: ${message}`
}

/** Options for {@link findLocaleProblems}. */
export type FindLocaleProblemsOptions = {
  /** Locales that must be found, each once. */
  locales: string[]
  /** Locale the others are compared with; must be one of `locales`. */
  sourceLocale: string
} & FullyUndefinable<{
  /** Locale the application falls back to; must be one of `locales`. */
  defaultLocale: string
}>

/**
 * Compares the found locales with the expected ones.
 *
 * @param catalogs - Found catalogs of every locale.
 * @param options - Expected locales.
 * @returns A source and a default locale that are not expected; then, for each expected locale, a
 *   tag that is not BCP 47, such as `en_US`, or not canonical, such as `pt-br` for `pt-BR`, a
 *   repetition in the list and a lack of catalogs; then found locales that are not expected.
 */
export function findLocaleProblems(
  catalogs: DeepReadonly<CatalogId[]>,
  { locales, sourceLocale, defaultLocale }: DeepReadonly<FindLocaleProblemsOptions>
): Problem[] {
  const found = new Set(catalogs.map(({ locale }) => locale))
  const extra = [...found.difference(new Set(locales))].sort()

  return [
    ...(!locales.includes(sourceLocale)
      ? [{ message: `source locale "${sourceLocale}" is not in the list of locales` }]
      : []),
    ...(defaultLocale != null && !locales.includes(defaultLocale)
      ? [{ message: `default locale "${defaultLocale}" is not in the list of locales` }]
      : []),
    ...[...new Set(locales)].flatMap(locale =>
      findMistakes(locale).map(message => ({ message, locale }))
    ),
    ...extra.map(locale => ({ message: "locale is not in the list of locales", locale })),
  ]

  // Helpers

  /** Tells everything that is wrong with an expected locale. */
  function findMistakes(locale: string): string[] {
    const mistakes: string[] = []
    // `Intl` and `Accept-Language` give canonical tags: `pt-br` would never equal what they return
    const tag = normalizeLocaleTag(locale)

    if (tag == null) {
      mistakes.push("locale is not a BCP 47 tag")
    } else if (tag !== locale) {
      mistakes.push(`locale is not canonical, use "${tag}"`)
    }

    if (locales.indexOf(locale) !== locales.lastIndexOf(locale)) {
      mistakes.push("locale is listed more than once")
    }

    if (!found.has(locale)) {
      mistakes.push("no messages found")
    }

    return mistakes
  }
}

/** Options for {@link findNamespaceProblems}. */
export type FindNamespaceProblemsOptions = {
  /** Locale the namespaces of the others are compared with. */
  sourceLocale: string
}

/**
 * Finds namespaces that cannot become properties of the messages object, and namespaces that a
 * locale lacks or has in excess of the source one.
 *
 * Within a locale: an empty namespace, a segment with a dot or another unusual character, a
 * segment `__proto__`, a namespace found twice, and a namespace that is both messages and a group
 * of other namespaces. Across locales, a locale without catalogs is skipped:
 * {@link findLocaleProblems} reports it. So is everything when the source locale has no catalogs.
 *
 * @param catalogs - Found catalogs of every locale.
 * @param options - Locale to compare the others with.
 * @returns Problems within every locale in the order of the catalogs, then missing and extra
 *   namespaces of every other locale.
 */
export function findNamespaceProblems(
  catalogs: DeepReadonly<CatalogId[]>,
  { sourceLocale }: DeepReadonly<FindNamespaceProblemsOptions>
): Problem[] {
  const catalogsByLocale = Map.groupBy(catalogs, ({ locale }) => locale)
  const sourceCatalogs = catalogsByLocale.get(sourceLocale)

  const nameProblems = Array.from(catalogsByLocale).flatMap(([locale, localeCatalogs]) => {
    const names = localeCatalogs.map(({ namespace }) => namespace.join("."))

    return localeCatalogs.flatMap(({ namespace }, index) =>
      findMistakes(namespace, index, names).map(message =>
        createProblem(message, locale, namespace)
      )
    )
  })

  const setProblems =
    sourceCatalogs != null
      ? Array.from(catalogsByLocale).flatMap(([locale, localeCatalogs]) => [
          ...findAbsent(sourceCatalogs, localeCatalogs).map(({ namespace }) =>
            createProblem("missing namespace", locale, namespace)
          ),
          ...findAbsent(localeCatalogs, sourceCatalogs).map(({ namespace }) =>
            createProblem("extra namespace", locale, namespace)
          ),
        ])
      : []

  return [...nameProblems, ...setProblems]

  // Helpers

  /** Tells everything that is wrong with a namespace among the names of its locale. */
  function findMistakes(
    namespace: DeepReadonly<string[]>,
    index: number,
    names: readonly string[]
  ): string[] {
    const unusable = findUnusableName(namespace)
    if (unusable != null) return [unusable]

    const mistakes: string[] = []
    const name = namespace.join(".")
    const nested = names.find(other => other.startsWith(`${name}.`))

    if (names.indexOf(name) !== index) {
      mistakes.push("namespace is found more than once")
    }

    if (nested != null) {
      mistakes.push(`namespace has both messages and nested "${nested}"`)
    }

    return mistakes
  }

  /** Tells why a namespace cannot be a path of properties; `undefined` when it can. */
  function findUnusableName(namespace: DeepReadonly<string[]>): string | undefined {
    if (namespace.length === 0) return "namespace is empty"

    const invalid = namespace.find(segment => !/^[\p{ID_Continue}-]+$/u.test(segment))
    if (invalid != null) return `rename "${invalid}": only letters, digits, "_" and "-" are allowed`

    // The loader builds an object literal, which takes `__proto__` for its prototype
    if (namespace.includes("__proto__")) return 'rename "__proto__": it sets the prototype'

    return undefined
  }

  /** Finds the expected catalogs whose namespaces the actual ones lack. */
  function findAbsent(
    expected: DeepReadonly<CatalogId[]>,
    actual: DeepReadonly<CatalogId[]>
  ): DeepReadonly<CatalogId[]> {
    const names = new Set(actual.map(({ namespace }) => namespace.join(".")))

    return expected.filter(({ namespace }) => !names.has(namespace.join(".")))
  }

  function createProblem(
    message: string,
    locale: string,
    namespace: DeepReadonly<string[]>
  ): Problem {
    return { message, locale, namespace: [...namespace] }
  }
}
