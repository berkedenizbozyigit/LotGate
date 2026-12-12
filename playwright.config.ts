import { defineConfig } from "@playwright/test";

// Run with `pnpm test:e2e`. The test signs in with the demo accounts from
// .env.local and uses the real Supabase project and the real OpenAI API.
const deployedUrl = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.ts",
  timeout: 180_000,
  expect: { timeout: 60_000 },
  workers: 1,
  use: { baseURL: deployedUrl ?? "http://localhost:3100" },
  // With E2E_BASE_URL set, the test runs against that deployment instead.
  webServer: deployedUrl
    ? undefined
    : {
      command: "pnpm build && pnpm exec next start -p 3100",
      url: "http://localhost:3100/login",
      timeout: 240_000,
      reuseExistingServer: false,
      },
});
