# @cutticat/i18n-codegen

Turn a folder of JSON translations into a typed module: constants, types and a loader. Check in CI
that the module is up to date and every locale has the keys of the source one.

## Contents

- [Overview](#overview)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Messages folder](#messages-folder)
- [Generated files](#generated-files)
- [CLI](#cli)
- [API](#api)
- [Compatibility](#compatibility)
- [Limitations](#limitations)
- [Documentation](#documentation)
- [Requirements](#requirements)

## Overview

Translations split into files (`en/common.json`, `en/pages/home.json`) need glue code: a list of
locales, a type of the whole tree and a function that loads a locale. Written by hand, it goes stale
with every new file, and a translation that lacks a key fails only when someone opens the page in
that language.

- `generate` writes the glue code from the folder
- `check` fails when the glue code is stale or a locale differs from the source one

The generated code has no dependencies and is not tied to a framework, so the package goes into
`devDependencies`.

## Installation

```bash
pnpm add -D @cutticat/i18n-codegen
```

Run the command through a script or `pnpm exec i18n-codegen`. Do not use `npx i18n-codegen` without
the package installed: it downloads an unrelated npm package of the same name.

## Quick start

Add two scripts with the same options, or move them to a [config](#config):

```json
{
  "scripts": {
    "generate:i18n": "i18n-codegen generate src/i18n/messages --locales hy,ru,en --source en --default hy --out src/i18n/generated",
    "check:i18n": "i18n-codegen check src/i18n/messages --locales hy,ru,en --source en --default hy --out src/i18n/generated"
  }
}
```

Run `pnpm generate:i18n` after adding, renaming or removing a file or a locale, and commit the
result. A new key in an existing file needs no run: the types read the JSON files. Run
`pnpm check:i18n` in CI.

Load the messages, for example in the request config of next-intl:

```typescript
import { hasLocale } from "next-intl"
import { getRequestConfig } from "next-intl/server"
import { defaultLocale, locales } from "./generated/constants"
import { loadMessages } from "./generated/loading"

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale
  const locale = hasLocale(locales, requested) ? requested : defaultLocale

  return { locale, messages: await loadMessages(locale) }
})
```

`check` compares the generated files as text, so keep formatters away from them. In Biome, add
`"!**/generated"` to `files.includes`; in Prettier, add the folder to `.prettierignore`.

With `core.autocrlf` on Windows, git checks the files out with CRLF and `check` reports them as out
of date. Fix the line endings in `.gitattributes`:

```text
src/i18n/generated/** text eol=lf
```

## Messages folder

One subfolder per locale, any depth inside:

- `src/i18n/messages/`
  - `en/`
    - `common.json` — namespace `common`
    - `pages/home.json` — namespace `pages.home`
  - `hy/` — the same files
  - `ru/` — the same files

Rules:

- The subfolders are exactly the locales in `--locales`, written as canonical BCP 47 tags: `pt-BR`,
  not `pt-br` or `pt_BR`. `Intl` silently falls back to another language for a malformed tag, and
  it returns canonical tags, which never equal another spelling
- File and folder names consist of letters, digits, `_` and `-`; `__proto__` is not allowed
- `pages.json` next to `pages/` is an error: both would claim `messages.pages`
- A file holds only strings and nested objects, in UTF-8
- Files and folders that start with a dot are ignored at any depth, and so are files that are not
  `.json` in lower case
- A symbolic link to a locale folder works like the folder itself; a broken one is ignored.
  Symbolic links inside a locale folder are ignored too

## Generated files

| File | Exports |
| --- | --- |
| `constants.ts` | `locales` in the order of `--locales`, `defaultLocale` with `--default`, `namespaces` |
| `types.ts` | `Locale`, `Namespace`, `Messages` |
| `loading.ts` | `loadMessages(locale)` |

There is no `index.ts` on purpose. Client components import `locales` from `constants.ts`, and the
loader with its JSON files stays out of their import graph. `--single-file` puts everything into one
file when that does not matter.

`types.ts` and `loading.ts` for `en` and `hy`, without the banner, imports and comments:

```typescript
// types.ts
export type Messages = {
  common: typeof import("../messages/en/common.json"),
  pages: {
    home: typeof import("../messages/en/pages/home.json"),
  },
}

// loading.ts
export async function loadMessages(locale: Locale): Promise<Messages> {
  const loaders = {
    en: () =>
      Promise.all([
        import("../messages/en/common.json", { with: { type: "json" } }),
        import("../messages/en/pages/home.json", { with: { type: "json" } }),
      ]),
    hy: () =>
      Promise.all([
        import("../messages/hy/common.json", { with: { type: "json" } }),
        import("../messages/hy/pages/home.json", { with: { type: "json" } }),
      ]),
  }
  if (!Object.hasOwn(loaders, locale)) throw new RangeError(`Unknown locale: ${locale}`)
  const modules = await loaders[locale]()

  return {
    common: modules[0].default,
    pages: {
      home: modules[1].default,
    },
  } as Messages
}
```

`Messages` comes from the source locale. The result is cast to it, so a translation that lacks a key
still compiles: `check` finds the gap. `loadMessages` throws a `RangeError` for a locale that is not
in the list, such as an unchecked one from a URL.

The default locale and the source one are different things: a site may open in Armenian while its
translations start from English. So nothing is assumed, and `defaultLocale` appears only with
`--default`.

## CLI

Both commands take the messages folder and the same options. Any of them may come from a
[config](#config) instead:

| Option | Meaning |
| --- | --- |
| `--config <file>` | Config to read instead of the closest `cutticat-i18n-codegen.json` |
| `--locales <locale,...>` | Comma-separated locales, in the order of the generated `locales`. Required |
| `--source <locale>` | Locale that defines the types, the files and the keys. Required |
| `--default <locale>` | Locale to export as `defaultLocale`. Without it there is no such constant |
| `--out <dir>` | Folder for the generated files. Required |
| `--single-file <name>` | Put every export into one `.ts` or `.mts` file, relative to `--out`: `index.ts` |
| `--plural-suffixes` | For `check`: treat `_one`, `_few` and the like as plural forms of one key |
| `--prefix <word>` | Word to put into every name, see [Names](#names) |
| `--*-name <name>` | Exact name of one export, see [Names](#names) |

Both exit with 1 on problems or an error and with 130 on Ctrl+C.

### Config

`cutticat-i18n-codegen.json` holds defaults for the options, so scripts do not repeat them. The
closest one is used, from the working directory up:

```json
{
  "$schema": "./node_modules/@cutticat/i18n-codegen/dist/config.schema.json",
  "locales": ["hy", "ru", "en"],
  "source": "en"
}
```

Two modules can share it and give the rest on the command line:

```json
{
  "scripts": {
    "generate:i18n:site": "i18n-codegen generate src/i18n/messages --default hy --out src/i18n/generated",
    "generate:i18n:admin": "i18n-codegen generate src/admin/messages --prefix admin --out src/admin/generated"
  }
}
```

- The keys are the options in camel case: `singleFile`, `messagesTypeName`. The folder is `messages`,
  and `locales` is an array. Only `--force` cannot be there
- An option on the command line wins. `--no-plural-suffixes` turns off `"pluralSuffixes": true`
- `messages` and `out` are relative to the config, on the command line to the working directory
- An unknown key or a value of a wrong type is an error

### Names

Two generated modules in one project, such as the site and its admin panel, need different names.
`--prefix` changes all of them, and an option of its own sets the exact name of one export:

| Export | With `--prefix admin` | Exact name |
| --- | --- | --- |
| `locales` | `adminLocales` | `--locales-name` |
| `defaultLocale` | `adminDefaultLocale` | `--default-locale-name` |
| `namespaces` | `adminNamespaces` | `--namespaces-name` |
| `Locale` | `AdminLocale` | `--locale-type-name` |
| `Namespace` | `AdminNamespace` | `--namespace-type-name` |
| `Messages` | `AdminMessages` | `--messages-type-name` |
| `loadMessages` | `loadAdminMessages` | `--load-messages-name` |

An exact name wins and gets no prefix: `--prefix admin --messages-type-name PanelTexts` exports
`PanelTexts` next to `AdminLocale`. Give `check` the same names as `generate`.

### `generate`

Writes the files that are missing or differ and prints their paths, or `Up to date`, so a dev server
watching the folder does not rebuild for nothing. `--force` writes every file.

When the folder breaks the rules above, it prints every problem and writes nothing:

```text
en_US: locale is not a BCP 47 tag
en_US: no messages found
```

A missing key in a translation does not stop it: that is the job of `check`.

### `check`

Changes nothing. Prints all problems and exits with 1 when there are any:

- a generated file is missing or out of date
- the folder breaks the rules above
- a locale has missing or extra files or keys compared to `--source`

```text
hy, pages.home, text: missing key

Problems found: 1
```

`--plural-suffixes` is for i18next, where every plural form is a key of its own: `item_one`,
`item_few`. Each locale then needs the forms of its own language: Russian has `_few` and `_many`,
English has not. Without the option `size_other` is an ordinary key.

## API

The CLI is a thin layer over the `Codegen` class. Use the class from a script when the options of
the CLI are not enough:

```typescript
import { Codegen, FileSearcher, formatProblem } from "@cutticat/i18n-codegen"

const codegen = new Codegen({ searcher: new FileSearcher({ dir: "src/i18n/messages" }) })
const options = {
  locales: ["hy", "ru", "en"],
  sourceLocale: "en",
  defaultLocale: "hy",
  outDir: "src/i18n/generated",
  // Relative to `outDir`, `..` works too: keep the loader with the server code
  files: { loadMessages: "server/loading.ts" },
  names: { messagesType: "AppMessages" },
}

await codegen.generate(options)

const problems = await codegen.check(options)
console.error(problems.map(formatProblem).join("\n"))
```

`generate` throws a `CodegenError` with every problem in `problems`, `check` returns them. A wrong
option throws an error of its own, such as a name in `names` that cannot be declared or a file in
`files` that is not `.ts` or `.mts`. Both take a `signal` to abort.

`Codegen` runs six stages, and each of them can be replaced:

| Stage | Does | Default |
| --- | --- | --- |
| `Searcher` | finds the catalogs: locale, namespace, a lazy read | `FileSearcher` |
| `Parser` | turns the bytes of a file into messages | `JsonParser` |
| `Validator` | finds mistakes in the messages, for `check` | `KeyValidator` |
| `Renderer` | renders the exports | `TypeScriptRenderer` |
| `Linker` | lays the exports out into files and adds imports | `TypeScriptLinker` |
| `Writer` | writes the files and tells the outdated ones | `FileWriter` |

`FileSearcher.byExtensions` finds files other than `.json`. Pair it with a parser of that format
for `check`, and for `generate` with a renderer whose loader can import those files: the default one
imports them as JSON modules. `TypeScriptLinker` takes the extension of imports between the
generated files (`js`, `ts` or `none`) and the banner comment.

Every stage has a `Proxy*` class that forwards the calls, so a custom stage overrides only what
changes:

```typescript
import { JsonParser, type MessageTree, ProxyParser } from "@cutticat/i18n-codegen"

class NotelessParser extends ProxyParser {
  override async parse(content: Uint8Array): Promise<MessageTree> {
    const { $note, ...messages } = await super.parse(content)
    return messages
  }
}

const parser = new NotelessParser(new JsonParser())
```

A validator gets the catalogs of every locale at once and returns problems instead of throwing. The
example walks the messages with `@cutticat/i18n`, which is installed separately:

```typescript
import { flattenMessageTree } from "@cutticat/i18n"
import { KeyValidator, type Validator } from "@cutticat/i18n-codegen"

const emptyValidator: Validator = {
  async validate({ catalogs }) {
    return catalogs.flatMap(({ locale, namespace, messages }) =>
      flattenMessageTree(messages)
        .filter(([, message]) => message.trim() === "")
        .map(([key]) => ({ message: "empty message", locale, namespace: [...namespace], key }))
    )
  },
}

const validators = [new KeyValidator(), emptyValidator]
```

A problem names its place by the parts it knows: the `locale`, the `namespace` and the `key`, the
last two as arrays of segments, or the generated `file`. `formatProblem` turns it into one line.

`findLocaleProblems`, `findNamespaceProblems`, `parseCatalogs` and `compareCatalogIds` are exported
for a pipeline of your own. Every export has its contract in JSDoc.

## Compatibility

`loading.ts` imports every JSON file by a literal path, so bundlers see each of them, with the
standard `type: "json"` attribute, which Node.js requires for JSON. Verified with:

| Environment | Result |
| --- | --- |
| Next.js 16.5 with Turbopack | production build and server work |
| Vite 8.4 and 7.3 | production build works |
| Node.js 24.14 and 26 without a bundler | works |
| TypeScript 5.3 to 7.1 | compiles with `bundler` and `nodenext` resolution |

TypeScript needs `resolveJsonModule` and `module` set to `node16` or later, `esnext` or `preserve`.
TypeScript 5.2 and older do not know import attributes, and `preserve` needs TypeScript 5.6.

## Limitations

- The module exports these seven names and nothing else. A custom renderer changes their code, not the
  set
- The generator never deletes files. After a change of the layout, remove the old ones by hand
- The messages and the generated files must be on one drive on Windows, and the path between them
  must not contain `#`, `%` or `?`: Node.js reads an import as a URL. The generator stops with an
  error in both cases
- ICU syntax and arguments of messages are not checked

## Documentation

- [Project structure](./documents/STRUCTURE.md)
- [Scripts](./documents/SCRIPTS.md)
- [Style guide](./documents/STYLE_GUIDE.md)
- [Contributing](./documents/CONTRIBUTING.md)

## Requirements

- Node.js >= 24.14.0
- TypeScript >= 5.3.0 for the generated code
- pnpm >= 12.21.0 for development
