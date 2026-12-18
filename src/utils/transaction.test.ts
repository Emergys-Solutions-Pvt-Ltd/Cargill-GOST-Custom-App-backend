import { beforeEach, describe, expect, it, vi } from "vitest";

const { client, connect } = vi.hoisted(() => {
  const client = { query: vi.fn(), release: vi.fn() };
  return { client, connect: vi.fn() };
});

vi.mock("../config/db.js", () => ({
  default: () => ({ connect }),
  getPool: () => ({ connect }),
}));

const { withTransaction } = await import("./transaction.js");

/** The SQL text of every client.query call, in order. */
const statements = (): string[] => client.query.mock.calls.map((call) => String(call[0]));

describe("withTransaction", () => {
  beforeEach(() => {
    connect.mockResolvedValue(client);
    client.query.mockResolvedValue({ rows: [] });
  });

  it("commits and returns the result when fn succeeds", async () => {
    const result = await withTransaction(async (c) => {
      await c.query("UPDATE t SET x = 1");
      return { userGuid: "abc" };
    });

    expect(result).toEqual({ userGuid: "abc" });
    expect(statements()).toEqual(["BEGIN", "UPDATE t SET x = 1", "COMMIT"]);
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it("rolls back but still returns an { error } result (business-rule rejection)", async () => {
    const result = await withTransaction(async () => ({ error: "LAST_SYSADMIN" }));

    expect(result).toEqual({ error: "LAST_SYSADMIN" });
    expect(statements()).toEqual(["BEGIN", "ROLLBACK"]);
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it("rolls back and rethrows when fn throws", async () => {
    const error = new Error("unique violation");

    await expect(
      withTransaction(async () => {
        throw error;
      }),
    ).rejects.toBe(error);

    expect(statements()).toEqual(["BEGIN", "ROLLBACK"]);
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it("releases the client even when ROLLBACK itself fails", async () => {
    client.query.mockImplementation(async (sql: string) => {
      if (sql === "ROLLBACK") throw new Error("connection lost");
      if (sql !== "BEGIN") throw new Error("query failed");
      return { rows: [] };
    });

    await expect(withTransaction(async (c) => c.query("SELECT 1"))).rejects.toThrow(
      "connection lost",
    );
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it("does not release anything when no connection could be made", async () => {
    connect.mockRejectedValue(new Error("timeout"));

    await expect(withTransaction(async () => "x")).rejects.toThrow("timeout");
    expect(client.release).not.toHaveBeenCalled();
  });
});
