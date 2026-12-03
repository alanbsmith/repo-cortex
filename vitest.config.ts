import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    // The tests make temporary git repos and run the CLI as a child process; each file is independent.
    testTimeout: 15_000,
  },
});
