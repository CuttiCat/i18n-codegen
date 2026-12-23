#!/usr/bin/env node

import { createRequire } from "node:module"
import path from "node:path"
import { Command, InvalidArgumentError, Option } from "commander"
import type { DeepReadonly } from "@cutticat/types"
import { Codegen, formatProblem } from "#/index.ts"
import { type CheckCommandOptions, check } from "./commands/check.ts"
import { type GenerateCommandOptions, generate } from "./commands/generate.ts"

// Constants

const defaultOption = new Option("--default <locale>", "Locale to export as `defaultLocale`")
const forceOption = new Option("--force", "Write every file, the up-to-date ones too")
const localesOption = new Option("--locales <list>", "Comma-separated locales, in output order")
  .argParser(parseLocales)
  .makeOptionMandatory()
const outOption = new Option(
  "--out <dir>",
  "Directory of the generated files"
).makeOptionMandatory()
const pluralSuffixesOption = new Option(
  "--plural-suffixes",
  "Treat _one, _few and the like as plural forms of one key"
)
const prefixOption = new Option(
  "--prefix <word>",
  "Word to put into every name: `admin` gives `adminLocales`, `AdminLocale`"
).helpGroup("Names of the exports:")
const singleFileOption = new Option("--single-file <name>", "Put every export into one file")
const sourceOption = new Option(
  "--source <locale>",
  "Locale the types and the other locales are based on"
).makeOptionMandatory()

/** Exports and the options with their exact names, in the order of the help. */
const nameOptions = [
  ["--locales-name", Codegen.defaultNames.locales],
  ["--default-locale-name", Codegen.defaultNames.defaultLocale],
  ["--namespaces-name", Codegen.defaultNames.namespaces],
  ["--locale-type-name", Codegen.defaultNames.localeType],
  ["--namespace-type-name", Codegen.defaultNames.namespaceType],
  ["--messages-type-name", Codegen.defaultNames.messagesType],
  ["--load-messages-name", Codegen.defaultNames.loadMessages],
].map(([flag, name]) =>
  new Option(`${flag} <name>`, `Exact name of \`${name}\``).helpGroup("Names of the exports:")
)

/** Options of both commands. */
const commonOptions = [
  localesOption,
  sourceOption,
  defaultOption,
  outOption,
  singleFileOption,
  prefixOption,
  ...nameOptions,
]

/** The package itself: `bin/i18n-codegen/` and `dist/bin/` are both two levels deep. */
const packageJson: { version: string } = createRequire(import.meta.url)("../../package.json")

// Entry point

const controller = new AbortController()
process.once("SIGINT", () => controller.abort())

// Commander exits by itself on a wrong argument, so only errors of the commands get here
main(controller.signal).catch(error => {
  // By the signal, not by the error: a stage may reject with any reason
  if (controller.signal.aborted) {
    process.exitCode = 130
    return
  }

  console.error(Error.isError(error) ? error.message : error)
  process.exitCode = 1
})

// Functions

async function main(signal: AbortSignal): Promise<void> {
  const program = new Command()
    .name("i18n-codegen")
    .description("Generate a typed module from a folder of JSON translations")
    .version(packageJson.version)
    .showHelpAfterError()

  const generateCommand = program
    .command("generate")
    .description("Write the files that are missing or out of date")
    .argument("<messages>", "Directory with one subdirectory per locale")
    .action(async (messages: string, options: DeepReadonly<GenerateCommandOptions>) => {
      // A `CodegenError` lists every problem in its message, so the handler of `main` prints it
      const paths = await generate(messages, { ...options, signal })
      console.info(paths.length > 0 ? paths.map(toRelative).join("\n") : "Up to date")
    })

  const checkCommand = program
    .command("check")
    .description("Check that the generated files are up to date and the translations match")
    .argument("<messages>", "Directory with one subdirectory per locale")
    .action(async (messages: string, options: DeepReadonly<CheckCommandOptions>) => {
      const problems = await check(messages, { ...options, signal })
      if (problems.length === 0) return

      const relative = problems.map(problem =>
        problem.file == null ? problem : { ...problem, file: toRelative(problem.file) }
      )
      console.error(relative.map(formatProblem).join("\n"))
      console.error(`\nProblems found: ${problems.length}`)
      process.exitCode = 1
    })

  for (const option of commonOptions) {
    generateCommand.addOption(option)
    checkCommand.addOption(option)
  }
  generateCommand.addOption(forceOption)
  checkCommand.addOption(pluralSuffixesOption)

  await program.parseAsync()
}

/** Splits `hy, ru,en` into locales; an empty item is a typo. */
function parseLocales(value: string): string[] {
  const locales = value.split(",").map(locale => locale.trim())
  if (locales.includes("")) throw new InvalidArgumentError(`Empty locale in "${value}"`)

  return locales
}

/** Path relative to the working directory, as the user typed the others. */
function toRelative(filePath: string): string {
  return path.relative(process.cwd(), filePath)
}
