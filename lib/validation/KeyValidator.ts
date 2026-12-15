import { findMessageKeyProblems } from "@cutticat/i18n"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { compareCatalogIds } from "../utils/catalogs.ts"
import type { Problem } from "../types.ts"
import type { ValidateOptions, Validator } from "./Validator.ts"

/** Options for {@link KeyValidator}. */
export type KeyValidatorOptions = FullyUndefinable<{
  /**
   * Whether plural forms are separate keys, as in i18next: `items_one`, `items_few`. Every locale
   * then needs the forms of its own language, the source one included; `_zero` is optional. The
   * suffixes are reserved for numbers: `gender_other` counts as a plural form too.
   *
   * Defaults to `false`: in other formats `size_other` is an ordinary key.
   */
  pluralSuffixes: boolean
}>

/** Finds keys that a locale lacks or has in excess of the source one. */
export class KeyValidator implements Validator {
  // Fields

  readonly #pluralSuffixes: boolean

  // Constructor

  /**
   * Creates a validator.
   *
   * @param options - How to compare the keys.
   */
  constructor({ pluralSuffixes = false }: Readonly<KeyValidatorOptions> = {}) {
    this.#pluralSuffixes = pluralSuffixes
  }

  // Methods

  /**
   * @inheritdoc
   * @throws {RangeError} When the source locale lacks a namespace, or a locale needs plural forms,
   *   but `Intl` has no plural rules for it.
   */
  async validate({
    catalogs,
    sourceLocale,
  }: DeepReadonly<ValidateOptions, AbortSignal>): Promise<Problem[]> {
    const pluralSuffixes = this.#pluralSuffixes
    const catalogsByName = Map.groupBy(catalogs, ({ namespace }) => namespace.join("."))

    return Array.from(catalogsByName)
      .flatMap(([name, group]) => {
        const source = group.find(({ locale }) => locale === sourceLocale)
        if (source == null) {
          throw new RangeError(
            `sourceLocale must have every namespace, "${sourceLocale}" lacks "${name}"`
          )
        }

        const trees = new Map(group.map(({ locale, messages }) => [locale, messages]))
        const problems = findMessageKeyProblems(trees, { sourceLocale, pluralSuffixes })

        return problems.map(({ kind, locale, path }) => ({
          message: `${kind} key`,
          locale,
          namespace: [...source.namespace],
          key: path,
        }))
      })
      .toSorted(compareCatalogIds)
  }
}
