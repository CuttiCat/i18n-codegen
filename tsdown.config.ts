import { defineConfig } from "tsdown"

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
  },
])
