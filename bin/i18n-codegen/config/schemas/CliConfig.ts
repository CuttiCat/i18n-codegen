import { z } from "zod"
import { defaultConfigName } from "../constants.ts"
import { ConfigSchema } from "./Config.ts"

/** Command line: the config and where to read the rest. */
export const CliConfigSchema = ConfigSchema.extend({
  config: z
    .string()
    .optional()
    .meta({
      description: `Defaults for the options, ${defaultConfigName} if there is one`,
      cli: { valueName: "file" },
    }),
})

/** Type inferred from {@link CliConfigSchema}. */
export type CliConfig = z.infer<typeof CliConfigSchema>
