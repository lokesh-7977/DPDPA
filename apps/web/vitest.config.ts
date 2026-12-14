import { defineConfig } from "vitest/config";

/** Unit tests of pure code (mappers, permissions, helpers). No Start / React plugins needed. */
export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});
