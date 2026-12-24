import { z } from "zod"
import { Codegen } from "#/index.ts"

/**
 * What the command line and the config file have in common. Every field is optional: either place
 * may leave it to the other. `cli` of the metadata is for the help.
 */
export const ConfigSchema = z
  .object({
    messages: z.string().meta({
      description: "Directory with one subdirectory per locale",
      // An argument, not an option
      cli: false,
    }),
    locales: z
      .array(z.string().min(1, "Empty locale"))
      .meta({ description: "Locales, in output order", cli: { valueName: "locale" } }),
    source: z.string().meta({
      description: "Locale the types and the other locales are based on",
      cli: { valueName: "locale" },
    }),
    default: z
      .string()
      .meta({ description: "Locale to export as `defaultLocale`", cli: { valueName: "locale" } }),
    out: z
      .string()
      .meta({ description: "Directory of the generated files", cli: { valueName: "dir" } }),
    singleFile: z
      .string()
      .meta({ description: "Put every export into one file", cli: { valueName: "name" } }),
    prefix: z.string().meta({
      description: "Word to put into every name: `admin` gives `adminLocales`, `AdminLocale`",
      cli: { valueName: "word", group: "Names of the exports:" },
    }),
    localesName: createNameSchema(Codegen.defaultNames.locales),
    defaultLocaleName: createNameSchema(Codegen.defaultNames.defaultLocale),
    namespacesName: createNameSchema(Codegen.defaultNames.namespaces),
    localeTypeName: createNameSchema(Codegen.defaultNames.localeType),
    namespaceTypeName: createNameSchema(Codegen.defaultNames.namespaceType),
    messagesTypeName: createNameSchema(Codegen.defaultNames.messagesType),
    loadMessagesName: createNameSchema(Codegen.defaultNames.loadMessages),
    pluralSuffixes: z.boolean().meta({
      description: "For check: treat _one, _few and the like as plural forms of one key",
    }),
  })
  .partial()

/** Type inferred from {@link ConfigSchema}. */
export type Config = z.infer<typeof ConfigSchema>

// Helpers

function createNameSchema(name: string) {
  return z.string().meta({
    description: `Exact name of \`${name}\``,
    cli: { valueName: "name", group: "Names of the exports:" },
  })
}
