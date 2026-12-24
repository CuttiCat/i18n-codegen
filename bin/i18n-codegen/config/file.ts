import path from "node:path"
import { z } from "zod"
import { findFilesByNames, readJsonFile } from "@cutticat/fs-extras"
import { omitUndefined } from "@cutticat/objects"
import { type FileConfig, FileConfigSchema } from "./schemas/index.ts"
import { defaultConfigName } from "./constants.ts"

/**
 * Loads a config file. Its directories are relative to the file, the result has absolute ones.
 *
 * @param filePath - File to read. By default the closest {@link defaultConfigName}, from the
 *   working directory up.
 * @returns The config; empty when there is no default file.
 * @throws {Error} When the file cannot be read or is wrong; the message starts with its path.
 */
export async function loadConfigFile(filePath?: string): Promise<FileConfig> {
  const [foundPath] =
    filePath == null
      ? await findFilesByNames(process.cwd(), [defaultConfigName], { type: "up", limit: 1 })
      : [filePath]
  if (foundPath == null) return {}

  const value = await readJsonFile(foundPath).catch(error => {
    throw new Error(`${foundPath}: ${error.message}`, { cause: error })
  })
  const { data, error } = FileConfigSchema.safeParse(value)
  if (error != null) throw new Error(`${foundPath}:\n${z.prettifyError(error)}`, { cause: error })

  const { messages, out, ...config } = data
  const dir = path.dirname(foundPath)

  return omitUndefined({
    ...config,
    messages: messages != null ? path.resolve(dir, messages) : undefined,
    out: out != null ? path.resolve(dir, out) : undefined,
  })
}
