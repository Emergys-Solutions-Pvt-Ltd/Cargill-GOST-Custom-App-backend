import { beforeEach, describe, expect, it, vi } from "vitest";

// A fake logger: re-importing the real one per test would start a new pino transport each time.
const { warn } = vi.hoisted(() => ({ warn: vi.fn() }));
vi.mock("../utils/logger.js", () => ({ default: { warn }, logger: { warn } }));

/**
 * getConfig() caches its result for the life of the module, so each test loads a fresh copy
 * (vi.resetModules) after setting the env vars it needs.
 */
const load = async () => {
  vi.resetModules();
  const { getConfig } = await import("./env.config.js");
  return { getConfig, warn };
};

describe("getConfig", () => {
  beforeEach(() => {
    // Start from the required DB vars only (set in vitest.config.ts); clear the optional ones.
    for (const key of [
      "DB_SSL",
      "DB_IDLE_TIMEOUT_MS",
      "DB_CONNECT_TIMEOUT_MS",
      "GOST_SCHEMA",
      "PORT",
      "CORS_ORIGINS",
    ]) {
      vi.stubEnv(key, undefined);
    }
  });

  it("reads the DB settings from DB_USERNAME (not DB_USER) and applies defaults", async () => {
    vi.stubEnv("DB_USER", "ignored_user");
    const { getConfig } = await load();

    const config = getConfig();

    expect(config.db).toEqual({
      host: "db.test.local",
      port: "5432",
      user: "test_user",
      password: "test_password",
      database: "test_db",
      ssl: true,
      idleTimeoutMs: 60_000,
      connectTimeoutMs: 15_000,
    });
    expect(config.port).toBe(3000);
    expect(config.gostSchema).toBe("gost");
    expect(config.corsOrigins).toEqual(["https://hr.dev.cglcloud.in"]);
    expect(config.tenantId).toBe("test-tenant");
    expect(config.clientId).toBe("test-client");
  });

  it("lists every missing required variable", async () => {
    vi.stubEnv("DB_HOST", "");
    vi.stubEnv("DB_PASSWORD", undefined);
    const { getConfig } = await load();

    expect(() => getConfig()).toThrow(
      "Missing required environment variables: DB_HOST, DB_PASSWORD",
    );
  });

  it("returns the same frozen object on every call", async () => {
    const { getConfig } = await load();

    const config = getConfig();

    expect(getConfig()).toBe(config);
    expect(Object.isFrozen(config)).toBe(true);
    expect(Object.isFrozen(config.db)).toBe(true);
    expect(Object.isFrozen(config.corsOrigins)).toBe(true);
  });

  it.each([
    ["false", false],
    [" FALSE ", false],
    ["true", true],
    ["no", true],
    ["", true],
  ])("DB_SSL=%j gives ssl %s (only 'false' turns it off)", async (value, expected) => {
    vi.stubEnv("DB_SSL", value);
    const { getConfig } = await load();

    expect(getConfig().db.ssl).toBe(expected);
  });

  it("uses valid timeout values", async () => {
    vi.stubEnv("DB_IDLE_TIMEOUT_MS", " 5000 ");
    vi.stubEnv("DB_CONNECT_TIMEOUT_MS", "2000");
    const { getConfig, warn } = await load();

    expect(getConfig().db).toMatchObject({ idleTimeoutMs: 5000, connectTimeoutMs: 2000 });
    expect(warn).not.toHaveBeenCalled();
  });

  it.each(["abc", "0", "-5", "1.5", "1e3x"])(
    "falls back to the default with a warning for DB_IDLE_TIMEOUT_MS=%j",
    async (value) => {
      vi.stubEnv("DB_IDLE_TIMEOUT_MS", value);
      const { getConfig, warn } = await load();

      expect(getConfig().db.idleTimeoutMs).toBe(60_000);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("DB_IDLE_TIMEOUT_MS"));
    },
  );

  it.each([
    ["  ", "gost"],
    [" gost_dev ", "gost_dev"],
  ])("GOST_SCHEMA=%j gives schema %j", async (value, expected) => {
    vi.stubEnv("GOST_SCHEMA", value);
    const { getConfig } = await load();

    expect(getConfig().gostSchema).toBe(expected);
  });

  it.each([
    ["8080", 8080],
    ["abc", 3000],
    ["0", 3000],
  ])("PORT=%j gives port %d", async (value, expected) => {
    vi.stubEnv("PORT", value);
    const { getConfig } = await load();

    expect(getConfig().port).toBe(expected);
  });

  it("splits CORS_ORIGINS on commas and drops blanks", async () => {
    vi.stubEnv("CORS_ORIGINS", " https://a.com, https://b.com ,, ");
    const { getConfig } = await load();

    expect(getConfig().corsOrigins).toEqual(["https://a.com", "https://b.com"]);
  });

  it("uses the default CORS origin when CORS_ORIGINS has only blanks", async () => {
    vi.stubEnv("CORS_ORIGINS", " , ,");
    const { getConfig } = await load();

    expect(getConfig().corsOrigins).toEqual(["https://hr.dev.cglcloud.in"]);
  });
});
