import alloyPlugin from "@alloy-js/rollup-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts", "test/**/*.test.tsx"],
    globalSetup: ["test/global-setup.ts"],
    typecheck: { enabled: true, include: ["test/types.test.ts"], tsconfig: "tsconfig.test.json" },
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
  esbuild: { jsx: "preserve", sourcemap: "both" },
  plugins: [alloyPlugin()],
});
