import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    environment: "node",
    setupFiles: ["./src/test/setup.ts"],
    /**
     * Vitest defaults to 5s, which the full-page jsdom renders sit right on
     * top of: the heaviest `ActivityLogsPage` cases mount the header, four KPI
     * cards and the table in one go and land between 3s and 4.5s on an
     * unloaded machine. That is not a real margin — the same test passes or
     * times out depending only on what else the machine is doing, which is how
     * `renders page header, KPI cards, and table with audit data` failed while
     * its twelve siblings passed.
     *
     * Raised rather than chased per-test: the cost is the mount itself, so any
     * of those cases can be the one that tips. A real hang still fails, just
     * 20s later.
     */
    testTimeout: 20_000,
    hookTimeout: 20_000,
    coverage: {
      provider: "v8",
      reportsDirectory: "./coverage",
      reporter: ["text", "json-summary", "lcov", "clover"],
      include: [
        "src/lib/**/*.{ts,tsx}",
        "src/features/**/binUtils.{ts,tsx}",
      ],
      exclude: [
        "**/*.test.{ts,tsx}",
        "**/*.spec.{ts,tsx}",
        "src/services/**",
        "src/components/**",
        "src/app/**",
      ],
      thresholds: {
        statements: 70,
        branches: 70,
        functions: 70,
        lines: 70,
      },
    },
  },
});
