import { z } from "zod"
import { ConfigSchema } from "./Config.ts"

/** Config file. Its JSON Schema is made of this one. */
export const FileConfigSchema = z.strictObject({
  $schema: z.string().optional(),
  ...ConfigSchema.shape,
})

/** Type inferred from {@link FileConfigSchema}. */
export type FileConfig = z.infer<typeof FileConfigSchema>
