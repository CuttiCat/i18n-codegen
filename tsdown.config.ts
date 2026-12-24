import { writeFile } from "node:fs/promises"
import { defineConfig } from "tsdown"
import { z } from "zod"
import { FileConfigSchema } from "./bin/i18n-codegen/config/index.ts"

export default defineConfig([
  {
    entry: "./lib/index.ts",
    platform: "node",
    tsconfig: "./tsconfig.build.json",
    dts: true,
  },
  {
    entry: { "i18n-codegen": "./bin/i18n-codegen/index.ts" },
    platform: "node",
    outDir: "./dist/bin",
    clean: false,
    dts: false,
    // The library is the other entry: import it instead of bundling a second copy
    deps: { neverBundle: ["#/index.ts"] },
    outputOptions: { paths: { "#/index.ts": "../index.mjs" } },
    // For editors: `$schema` of the config points here
    onSuccess: async () => {
      const schema = z.toJSONSchema(FileConfigSchema, { target: "draft-7" })
      await writeFile("./dist/config.schema.json", `${JSON.stringify(schema, null, 2)}\n`)
    },
  },
])
