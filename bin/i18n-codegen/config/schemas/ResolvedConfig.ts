import type { z } from "zod"
import { ConfigSchema } from "./Config.ts"

/** What the commands work with: the command line and the config file together. */
export const ResolvedConfigSchema = ConfigSchema.required({
  messages: true,
  locales: true,
  source: true,
  out: true,
})

/** Type inferred from {@link ResolvedConfigSchema}. */
export type ResolvedConfig = z.infer<typeof ResolvedConfigSchema>
