import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

interface FakePool {
  options: Record<string, unknown>;
  /** The original pool.query (before db.ts wraps it with the retry). */
  rawQuery: ReturnType<typeof vi.fn>;
  query: (...args: unknown[]) => Promise<unknown>;
  connect: ReturnType<typeof vi.fn>;
  end: ReturnType<typeof vi.fn>;
  on: ReturnType<typeof vi.fn>;
}

const { pools, typeParsers } = vi.hoisted(() => ({
  pools: [] as FakePool[],
  typeParsers: new Map<number, (value: string) => unknown>(),
}));

vi.mock("pg", () => {
  class Pool {
    options: Record<string, unknown>;
    rawQuery = vi.fn();
    query = this.rawQuery as unknown as FakePool["query"];
    connect = vi.fn();
    end = vi.fn(async () => undefined);
    on = vi.fn();
    constructor(options: Record<string, unknown>) {
      this.options = options;
      pools.push(this as unknown as FakePool);
    }
  }
  return {
    default: {
      Pool,
      // A plain function (not vi.fn), so mockReset does not wipe what db.ts registered on import.
      types: {
        setTypeParser: (oid: number, fn: (v: string) => unknown) => typeParsers.set(oid, fn),
      },
    },
  };
});

const { checkConnection, closePool, getPool } = await import("./db.js");
const { default: logger } = await import("../utils/logger.js");

const connectionError = (code: string) => Object.assign(new Error(`socket ${code}`), { code });

/** Creates the pool and returns its fake, with a fresh rawQuery mock. */
const createPool = (): FakePool => {
  getPool();
  return pools.at(-1)!;
};

describe("db pool", () => {
  beforeEach(() => {
    pools.length = 0;
  });

  afterEach(async () => {
    await closePool();
  });

  it("parses TIMESTAMP WITHOUT TIME ZONE (OID 1114) as UTC", () => {
    const parse = typeParsers.get(1114)!;

    expect((parse("2026-12-18 10:30:00") as Date).toISOString()).toBe("2026-12-18T10:30:00.000Z");
  });

  it("creates one pool lazily from the config and reuses it", () => {
    const first = getPool();

    expect(getPool()).toBe(first);
    expect(pools).toHaveLength(1);
    expect(pools[0]!.options).toMatchObject({
      host: "db.test.local",
      port: 5432,
      user: "test_user",
      password: "test_password",
      database: "test_db",
      ssl: { rejectUnauthorized: false },
      idleTimeoutMillis: 60_000,
      connectionTimeoutMillis: 15_000,
      keepAlive: true,
    });
    expect(pools[0]!.on).toHaveBeenCalledWith("error", expect.any(Function));
  });

  it("logs (and does not crash on) an idle client error", () => {
    const warn = vi.spyOn(logger, "warn");
    const pool = createPool();
    const onError = pool.on.mock.calls[0]![1] as (err: Error) => void;

    onError(new Error("idle client died"));

    expect(warn).toHaveBeenCalled();
  });

  it("closePool ends the pool, and the next getPool creates a new one", async () => {
    const pool = createPool();

    await closePool();
    getPool();

    expect(pool.end).toHaveBeenCalledTimes(1);
    expect(pools).toHaveLength(2);
  });

  describe("read retry on a dropped connection", () => {
    it.each([
      ["ECONNRESET", connectionError("ECONNRESET")],
      ["EPIPE", connectionError("EPIPE")],
      ["ETIMEDOUT", connectionError("ETIMEDOUT")],
      ["57P01 (admin shutdown)", connectionError("57P01")],
      ["08006 (connection failure)", connectionError("08006")],
      ["'Connection terminated unexpectedly'", new Error("Connection terminated unexpectedly")],
    ])("retries a SELECT once after %s", async (_label, error) => {
      const pool = createPool();
      pool.rawQuery.mockRejectedValueOnce(error).mockResolvedValueOnce({ rows: [{ n: 1 }] });

      await expect(getPool().query("SELECT 1", [])).resolves.toEqual({ rows: [{ n: 1 }] });
      expect(pool.rawQuery).toHaveBeenCalledTimes(2);
      expect(pool.rawQuery).toHaveBeenLastCalledWith("SELECT 1", []);
    });

    it.each([
      ["a WITH query", "  WITH x AS (SELECT 1) SELECT * FROM x"],
      ["a config object", { text: "select * from t" }],
    ])("retries %s", async (_label, sql) => {
      const pool = createPool();
      pool.rawQuery
        .mockRejectedValueOnce(connectionError("ECONNRESET"))
        .mockResolvedValueOnce("ok");

      await expect(getPool().query(sql as string)).resolves.toBe("ok");
      expect(pool.rawQuery).toHaveBeenCalledTimes(2);
    });

    it("gives up after the single retry", async () => {
      const pool = createPool();
      pool.rawQuery.mockRejectedValue(connectionError("ECONNRESET"));

      await expect(getPool().query("SELECT 1")).rejects.toThrow("socket ECONNRESET");
      expect(pool.rawQuery).toHaveBeenCalledTimes(2);
    });

    it.each([
      ["INSERT", "INSERT INTO t VALUES (1)"],
      ["UPDATE", "UPDATE t SET x = 1"],
      ["DELETE", "DELETE FROM t"],
      ["WITH ... INSERT", "WITH x AS (SELECT 1) INSERT INTO t SELECT * FROM x"],
      ["WITH ... UPDATE", 'WITH x AS (SELECT 1) UPDATE gost."t" SET y = 1'],
      ["WITH ... DELETE", "WITH x AS (SELECT 1) DELETE FROM t"],
      ["BEGIN", "BEGIN"],
    ])("never retries a write (%s), which may already have run", async (_label, sql) => {
      const pool = createPool();
      pool.rawQuery.mockRejectedValue(connectionError("ECONNRESET"));

      await expect(getPool().query(sql)).rejects.toThrow();
      expect(pool.rawQuery).toHaveBeenCalledTimes(1);
    });

    it("does not retry an SQL error (e.g. syntax error 42601)", async () => {
      const pool = createPool();
      pool.rawQuery.mockRejectedValue(connectionError("42601"));

      await expect(getPool().query("SELECT bad")).rejects.toThrow();
      expect(pool.rawQuery).toHaveBeenCalledTimes(1);
    });
  });

  describe("checkConnection", () => {
    it("connects and releases the client", async () => {
      const pool = createPool();
      const release = vi.fn();
      pool.connect.mockResolvedValue({ release });

      await checkConnection();

      expect(release).toHaveBeenCalledTimes(1);
    });

    it("logs and does not throw when the DB is unreachable", async () => {
      const error = vi.spyOn(logger, "error");
      const pool = createPool();
      pool.connect.mockRejectedValue(new Error("timeout"));

      await expect(checkConnection()).resolves.toBeUndefined();
      expect(error).toHaveBeenCalled();
    });
  });
});
