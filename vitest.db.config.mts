import { defineConfig } from "vitest/config";

// Runs the migrations on a throwaway Postgres. Needs no Docker, account or keys.
export default defineConfig({
  test: {
    include: ["supabase/tests/**/*.db.test.ts"],
    globalSetup: "supabase/tests/global-setup.ts",
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
