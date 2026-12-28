# @cutticat/i18n-codegen structure

> File and directory organization of `@cutticat/i18n-codegen`

## Contents

- [Overview](#overview)
- [Root directory](#root-directory)
- [Configuration](#configuration)

## Overview

ESM TypeScript library and CLI built with [tsdown](https://tsdown.dev/). `lib/` is the library, its
public entry is `lib/index.ts`. `bin/` is the command line on top of it: it parses arguments and
prints. Tests live in `tests/`, build output in `dist/`.

`lib/` has one folder per stage of the pipeline. A folder holds the contract of the stage, its
default implementation and a `Proxy*` class that forwards every call, plus an `index.ts` barrel.
`errors/` and `utils/` are not stages: they hold the error class and the checks the stages share.

## Root directory

- `i18n-codegen/`
  - `bin/i18n-codegen/` — command line
    - `index.ts` — `commander` entry: puts the command line on top of the config file, prints, sets
      exit codes
    - `config/`
      - `schemas/` — Zod schemas that types, options and the JSON Schema come from: `Config`
        with every field optional, `CliConfig` and `FileConfig` on top of it, and `ResolvedConfig`
        with the required ones
      - `constants.ts` — name of the default file
      - `cli.ts` — creates the options
      - `file.ts` — finds and reads the config file
    - `commands/`
      - `common.ts` — what both commands share: mapping of the config to `Codegen`
      - `check.ts` — `i18n-codegen check`
      - `generate.ts` — `i18n-codegen generate`
  - `lib/` — library
    - `errors/` — `CodegenError`
    - `linking/` — `Linker`: lays declarations out into files and adds imports
    - `parsing/` — `Parser`: bytes of a file into messages
    - `rendering/` — `Renderer`: the exports of the generated module
    - `searching/` — `Searcher`: finds the catalogs of every locale
    - `utils/` — checks of locales and namespaces, `parseCatalogs`, `formatProblem`
    - `validation/` — `Validator`: mistakes in the messages, for `check`
    - `writing/` — `Writer`: stores the files and finds the outdated ones
    - `Codegen.ts` — runs the stages; options of both commands
    - `index.ts` — public entry
    - `types.ts` — types common to the pipeline: catalogs, declarations, problems
  - `tests/` — Tests (Node.js test runner, native type stripping)
    - `bin/` — mirrors `bin/`
    - `lib/` — mirrors `lib/`
  - `documents/` — Documentation
  - `dist/` — Build artifacts (generated, not committed)
  - `package.json`
  - `tsconfig.json`
  - `tsconfig.build.json`
  - `tsdown.config.ts`
  - `biome.json`
  - `gitflic-ci.yaml`
  - `pnpm-workspace.yaml`
  - `pnpm-lock.yaml`
  - `.markdownlint.json`
  - `.editorconfig`
  - `.gitignore`
  - `.gitattributes`
  - `.husky/` — git hooks (`pre-commit`, `pre-push`), installed by `pnpm install`
  - `.vscode/`
    - `settings.json` — shared editor settings
    - `extensions.json` — recommended VS Code extensions
  - `LICENSE.txt`
  - `README.md`

Tests are split into `tests/lib` and `tests/bin`, unlike the flat `tests/` of the style guide: the
library and the command line are two trees, and their tests do not mix.

## Configuration

- **package.json** `imports` — `#/*` → `./lib/*` and `#bin/*` → `./bin/*`; `bin/` and the
  tests import the code through them
- **package.json** `exports` — `.` → `./dist/index.mjs` with `./dist/index.d.mts`, and
  `package.json`; `bin` — `i18n-codegen` → `./dist/bin/i18n-codegen.mjs`
- **tsconfig.json** — TypeScript 7 for `lib/`, `bin/`, `tests/` and `tsdown.config.ts`; `.ts` import
  extensions and erasable syntax only, so Node.js runs the sources as is;
  `lib` matches the `engines.node` floor and moves with it
- **tsdown.config.ts** — two entries: `lib/index.ts` to `dist/` with `.d.ts`, and
  `bin/i18n-codegen/index.ts` to `dist/bin/` without; the CLI imports `../index.mjs` instead of
  bundling the library again. After the build it writes `dist/config.schema.json` for editors
- **tsconfig.build.json** — declarations for `lib/` only, with `isolatedDeclarations`
- **biome.json** — lint, format and import order (Markdown formatter off); the rules it
  enforces are listed in [STYLE_GUIDE.md](STYLE_GUIDE.md#checked-by-tools)
- **pnpm-workspace.yaml** — pnpm settings: tsdown agent skills are denied; `@cutticat/*` skips
  the one-day `minimumReleaseAge` delay, since our own CI publishes it
- **.markdownlint.json** — Markdown line length **100** (MD013); see
  [STYLE_GUIDE.md](STYLE_GUIDE.md#markdown)
- **.vscode/settings.json** — shared VS Code settings
- **.vscode/extensions.json** — Biome, markdownlint and TypeScript 7
  recommendations
- **gitflic-ci.yaml** — lint → test/build → publish on git tag
