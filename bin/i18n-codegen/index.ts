#!/usr/bin/env node

import { createRequire } from "node:module"
import path from "node:path"
import { Command } from "commander"
import { z } from "zod"
import { omitUndefined } from "@cutticat/objects"
import type { DeepReadonly } from "@cutticat/types"
import { decodeOptions } from "@cutticat/zod-commander-options"
import { formatProblem } from "#/index.ts"
import { check, generate } from "./commands/index.ts"
import {
  type CliConfig,
  ConfigSchema,
  createOptions,
  loadConfigFile,
  type ResolvedConfig,
  ResolvedConfigSchema,
} from "./config/index.ts"

// Constants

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

  if (error instanceof z.ZodError) console.error(z.prettifyError(error))
  else console.error(Error.isError(error) ? error.message : error)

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
    .option("--force", "Write every file, the up-to-date ones too")
    .action(async (messages, options) => {
      const config = await resolveConfig(messages, options)
      // A `CodegenError` lists every problem in its message, so the handler of `main` prints it
      const paths = await generate(config, { force: options.force, signal })
      console.info(paths.length > 0 ? paths.map(toRelative).join("\n") : "Up to date")
    })

  const checkCommand = program
    .command("check")
    .description("Check that the generated files are up to date and the translations match")
    .action(async (messages, options) => {
      const config = await resolveConfig(messages, options)
      const problems = await check(config, { signal })
      if (problems.length === 0) return

      const relative = problems.map(problem =>
        problem.file == null ? problem : { ...problem, file: toRelative(problem.file) }
      )
      console.error(relative.map(formatProblem).join("\n"))
      console.error(`\nProblems found: ${problems.length}`)
      process.exitCode = 1
    })

  for (const command of [generateCommand, checkCommand]) {
    command.argument("[messages]", ConfigSchema.shape.messages.unwrap().description)
    for (const option of createOptions()) command.addOption(option)
  }

  await program.parseAsync()
}

/** Puts the command line on top of the config file. */
async function resolveConfig(
  messages: string | undefined,
  options: DeepReadonly<CliConfig>
): Promise<ResolvedConfig> {
  const fileConfig = await loadConfigFile(options.config)

  const config = decodeOptions(ConfigSchema, options, {
    base: { ...fileConfig, ...omitUndefined({ messages }) },
  })

  // The values are checked by now, so only a missing one can fail
  return ResolvedConfigSchema.parse(config, {
    error: () => "Set it on the command line or in the config",
  })
}

/** Path relative to the working directory, as the user typed the others. */
function toRelative(filePath: string): string {
  return path.relative(process.cwd(), filePath)
}
