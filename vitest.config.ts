import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
    setupFiles: ["src/test/setup.ts"],
    // Reset every vi.fn() (calls and one-off implementations) and env stubs before each test.
    mockReset: true,
    unstubEnvs: true,
    // Dummy values only: unit tests never connect to a database or to Azure AD.
    env: {
      NODE_ENV: "test",
      LOG_LEVEL: "silent",
      DB_HOST: "db.test.local",
      DB_PORT: "5432",
      DB_NAME: "test_db",
      DB_USERNAME: "test_user",
      DB_PASSWORD: "test_password",
      GOST_SCHEMA: "gost",
      AZURE_AD_TENANT_ID: "test-tenant",
      AZURE_AD_CLIENT_ID: "test-client",
    },
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.test.ts", "src/test/**", "src/**/*.types.ts", "src/types/**"],
      reporter: ["text-summary", "html"],
    },
  },
});
