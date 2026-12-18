import { describe, expect, it, vi } from "vitest";
import { pgError, queryResult } from "../../test/helpers.js";
import type { LanguagePreference, UserProfileRow } from "./auth.types.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const { addLastLoginModel, getUserByEmailModel, updateLanguageModel } =
  await import("./auth.model.js");

/** Collapses whitespace so SQL fragments can be matched regardless of indentation. */
const squash = (sql: string): string => sql.replace(/\s+/g, " ").trim();

/** SQL text and bound params of the n-th query call. */
const callAt = (n = 0) => {
  const [sql, params] = query.mock.calls[n]! as [string, unknown[]];
  return { sql: squash(sql), params };
};

const EMAIL = "Virat.Kohli@Cargill.com";

// ─── getUserByEmailModel ───────────────────────────────────────────────────────

describe("getUserByEmailModel", () => {
  const profile: UserProfileRow = {
    userId: "7",
    userName: "Virat",
    roleCode: "sysadmin",
    roleName: "sysadmin",
    language: "es",
  };

  it("selects the profile from gost.tbl_gost_app_user by a case-insensitive bound email", async () => {
    query.mockResolvedValue(queryResult([profile]));

    await expect(getUserByEmailModel(EMAIL)).resolves.toEqual(profile);

    const { sql, params } = callAt();
    expect(sql).toContain('SELECT col_user_id::text AS "userId"');
    expect(sql).toContain('col_user_name AS "userName"');
    expect(sql).toContain('col_role AS "roleCode"');
    expect(sql).toContain('col_role AS "roleName"');
    expect(sql).toContain('col_language AS "language"');
    expect(sql).toContain("FROM gost.tbl_gost_app_user");
    expect(sql).toContain("WHERE LOWER(col_email) = LOWER($1)");
    expect(sql).toContain("LIMIT 1");
    expect(params).toEqual([EMAIL]);
    expect(sql).not.toContain(EMAIL);
  });

  it("returns undefined when no user has that email", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(getUserByEmailModel("nobody@cargill.com")).resolves.toBeUndefined();
  });

  it("keeps SQL-sensitive input out of the SQL text", async () => {
    query.mockResolvedValue(queryResult([]));
    const nasty = "x'; DROP TABLE gost.tbl_gost_app_user; --@cargill.com";

    await getUserByEmailModel(nasty);

    const { sql, params } = callAt();
    expect(sql).not.toContain("DROP TABLE");
    expect(params).toEqual([nasty]);
  });

  it("propagates DB errors", async () => {
    const err = pgError("ECONNRESET");
    query.mockRejectedValue(err);

    await expect(getUserByEmailModel(EMAIL)).rejects.toBe(err);
  });
});

// ─── addLastLoginModel ─────────────────────────────────────────────────────────

describe("addLastLoginModel", () => {
  it("stamps col_last_login_at for the case-insensitive bound email and returns the row", async () => {
    const row = { userGuid: "11111111-1111-1111-1111-111111111111", lastLoginAt: new Date(0) };
    query.mockResolvedValue(queryResult([row]));

    await expect(addLastLoginModel(EMAIL)).resolves.toEqual(row);

    const { sql, params } = callAt();
    expect(sql).toContain("UPDATE gost.tbl_gost_app_user");
    expect(sql).toContain("SET col_last_login_at = NOW()");
    expect(sql).toContain("WHERE LOWER(col_email) = LOWER($1)");
    expect(sql).toContain(
      'RETURNING col_user_guid AS "userGuid", col_last_login_at AS "lastLoginAt"',
    );
    expect(params).toEqual([EMAIL]);
    expect(sql).not.toContain(EMAIL);
  });

  it("returns undefined when no row was updated", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(addLastLoginModel("nobody@cargill.com")).resolves.toBeUndefined();
  });

  it("propagates DB errors", async () => {
    const err = pgError("57P01");
    query.mockRejectedValue(err);

    await expect(addLastLoginModel(EMAIL)).rejects.toBe(err);
  });
});

// ─── updateLanguageModel ───────────────────────────────────────────────────────

describe("updateLanguageModel", () => {
  it("saves col_language as $2 for the case-insensitive email in $1 and returns it", async () => {
    const saved: LanguagePreference = { language: "es" };
    query.mockResolvedValue(queryResult([saved]));

    await expect(updateLanguageModel(EMAIL, "es")).resolves.toEqual(saved);

    const { sql, params } = callAt();
    expect(sql).toContain("UPDATE gost.tbl_gost_app_user");
    expect(sql).toContain("SET col_language = $2");
    expect(sql).toContain("WHERE LOWER(col_email) = LOWER($1)");
    expect(sql).toContain('RETURNING col_language AS "language"');
    expect(params).toEqual([EMAIL, "es"]);
    expect(sql).not.toContain(EMAIL);
  });

  it("does not touch the admin-edit audit columns", async () => {
    query.mockResolvedValue(queryResult([{ language: "en" }]));

    await updateLanguageModel(EMAIL, "en");

    const { sql } = callAt();
    expect(sql).not.toContain("col_updated_by");
    expect(sql).not.toContain("col_updated_at");
  });

  it("returns undefined when no user has that email", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(updateLanguageModel("nobody@cargill.com", "en")).resolves.toBeUndefined();
  });

  it("propagates DB errors", async () => {
    const err = pgError("ECONNRESET");
    query.mockRejectedValue(err);

    await expect(updateLanguageModel(EMAIL, "en")).rejects.toBe(err);
  });
});
