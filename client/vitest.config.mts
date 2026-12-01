import {fileURLToPath} from "node:url";

import {defineConfig} from "vitest/config";

/** Absolute path inside this app, with forward slashes (Vite aliases need them on Windows). */
const fromRoot = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url)).replaceAll("\\", "/");

export default defineConfig({
  resolve: {
    alias: [
      // Same "@/…" path alias as tsconfig.json
      {find: /^@\/(.*)$/, replacement: `${fromRoot("./")}$1`},
      // `server-only` throws outside Next's server bundles; it's a no-op in tests.
      {find: /^server-only$/, replacement: fromRoot("./test/server-only.ts")},
    ],
  },
  test: {
    environment: "node",
    include: ["**/*.test.ts"],
    exclude: ["node_modules/**", ".next/**"],
    env: {
      NEXT_PUBLIC_STRAPI_URL: "http://strapi.test",
    },
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
  },
});
