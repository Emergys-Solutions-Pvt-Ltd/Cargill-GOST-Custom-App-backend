import { beforeEach, describe, expect, it, vi } from "vitest";
import { pgError, queryResult } from "../../test/helpers.js";
import type { AddUserInput, EditUserInput } from "./rbac.types.js";

const { query, client } = vi.hoisted(() => ({
  query: vi.fn(),
  client: { query: vi.fn() },
}));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));
// Run the callback with a fake client; BEGIN/COMMIT/ROLLBACK are tested in transaction.test.ts.
vi.mock("../../utils/transaction.js", () => ({
  withTransaction: (fn: (c: typeof client) => Promise<unknown>) => fn(client),
}));

const { addUserModel, deleteUsersModel, editUserModel, getUsersModel } =
  await import("./rbac.model.js");

const EMAIL_UNIQUE = "gost_uq_app_user_email_ci";
const NAME_UNIQUE = "gost_uq_app_user_user_name_ci";

const G1 = "11111111-1111-1111-1111-111111111111";
const G2 = "22222222-2222-2222-2222-222222222222";
const G3 = "33333333-3333-3333-3333-333333333333";

interface LockedRow {
  guid: string;
  email: string;
  role: string;
}

// ─── addUserModel ──────────────────────────────────────────────────────────────

describe("addUserModel", () => {
  const input: AddUserInput = {
    role: "user",
    userName: "Virat",
    email: "virat@cargill.com",
    phoneNo: "+919876543210",
    createdBy: "admin@cargill.com",
  };

  it("inserts with bound params and returns the new userGuid", async () => {
    query.mockResolvedValue(queryResult([{ userGuid: G1 }]));

    await expect(addUserModel(input)).resolves.toEqual({ userGuid: G1 });

    const [sql, params] = query.mock.calls[0]!;
    expect(sql).toContain("INSERT INTO gost.tbl_gost_app_user");
    expect(sql).toContain("VALUES ($1, $2, $3, $4, $5)");
    expect(params).toEqual([
      "Virat",
      "virat@cargill.com",
      "+919876543210",
      "user",
      "admin@cargill.com",
    ]);
  });

  it.each([
    [EMAIL_UNIQUE, "EMAIL_EXISTS"],
    [NAME_UNIQUE, "USER_NAME_EXISTS"],
  ])("maps a unique violation on %s to %s", async (constraint, code) => {
    query.mockRejectedValue(pgError("23505", constraint));

    await expect(addUserModel(input)).resolves.toEqual({ error: code });
  });

  it("rethrows a unique violation on any other constraint", async () => {
    const err = pgError("23505", "some_other_index");
    query.mockRejectedValue(err);

    await expect(addUserModel(input)).rejects.toBe(err);
  });

  it("rethrows other DB errors", async () => {
    const err = pgError("ECONNRESET");
    query.mockRejectedValue(err);

    await expect(addUserModel(input)).rejects.toBe(err);
  });
});

// ─── getUsersModel ─────────────────────────────────────────────────────────────

describe("getUsersModel", () => {
  const base = { page: 1, pageSize: 8, sortBy: "createdAt" as const, sortOrder: "desc" as const };

  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "17" }])
        : queryResult([
            { userGuid: G1, roleCode: "user", userName: "A", email: "a@x.com", phoneNo: null },
          ]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("returns the rows and the total as a number, running both queries", async () => {
    const result = await getUsersModel(base);

    expect(result.totalItems).toBe(17);
    expect(result.rows).toHaveLength(1);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("without a search: no WHERE, LIMIT $1 OFFSET $2", async () => {
    await getUsersModel(base);

    const [sql, params] = rowsCall();
    expect(sql).not.toContain("WHERE");
    expect(sql).toContain("LIMIT  $1 OFFSET $2");
    expect(params).toEqual([8, 0]);
    expect(countCall()[1]).toEqual([]);
  });

  it("computes the offset from page and pageSize", async () => {
    await getUsersModel({ ...base, page: 3, pageSize: 10 });

    expect(rowsCall()[1]).toEqual([10, 20]);
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["empty", ""],
    ["punctuation only", "@@ -- !!"],
  ])("treats a %s search as no filter", async (_label, search) => {
    await getUsersModel({ ...base, search });

    expect(rowsCall()[0]).not.toContain("WHERE");
  });

  it("uses a whole-word tsvector search with the text as a bound param", async () => {
    await getUsersModel({ ...base, search: "virat@gmail.com" });

    const [sql, params] = rowsCall();
    expect(sql).toContain("col_app_user_search_vector @@");
    expect(sql).toContain("plainto_tsquery('simple'");
    expect(sql).not.toContain("virat");
    expect(sql).not.toContain("regexp_replace(COALESCE(col_phone_no");
    expect(sql).toContain("LIMIT  $2 OFFSET $3");
    expect(params).toEqual(["virat@gmail.com", 8, 0]);
    expect(countCall()[1]).toEqual(["virat@gmail.com"]);
  });

  it("adds a digits-only phone match for a phone-like search with 4+ digits", async () => {
    await getUsersModel({ ...base, search: "+91 89865-78909" });

    const [sql, params] = rowsCall();
    expect(sql).toContain("OR regexp_replace(COALESCE(col_phone_no, ''), '[^0-9]', '', 'g') LIKE");
    expect(sql).toContain("LIMIT  $3 OFFSET $4");
    expect(params).toEqual(["+91 89865-78909", "918986578909", 8, 0]);
    expect(countCall()[1]).toEqual(["+91 89865-78909", "918986578909"]);
  });

  it("does not add the phone match for fewer than 4 digits", async () => {
    await getUsersModel({ ...base, search: "123" });

    expect(rowsCall()[0]).not.toContain("col_phone_no, ''");
  });

  it("does not add the phone match when the search has letters", async () => {
    await getUsersModel({ ...base, search: "virat 98765" });

    expect(rowsCall()[0]).not.toContain("col_phone_no, ''");
  });

  it.each([
    ["roleCode", "asc", "col_role ASC NULLS LAST, col_user_id ASC"],
    ["userName", "asc", "LOWER(col_user_name) ASC NULLS LAST, col_user_id ASC"],
    ["email", "desc", "LOWER(col_email) DESC NULLS LAST, col_user_id DESC"],
    ["phoneNo", "asc", "col_phone_no ASC NULLS LAST, col_user_id ASC"],
    ["createdAt", "desc", "col_created_at DESC NULLS LAST, col_user_id DESC"],
  ] as const)("sorts by %s %s using a fixed SQL expression", async (sortBy, sortOrder, orderBy) => {
    await getUsersModel({ ...base, sortBy, sortOrder });

    expect(rowsCall()[0]).toContain(`ORDER  BY ${orderBy}`);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(getUsersModel(base)).rejects.toThrow("db down");
  });
});

// ─── editUserModel ─────────────────────────────────────────────────────────────

describe("editUserModel", () => {
  const input: EditUserInput = {
    userGuid: G1,
    userName: "Virat",
    email: "virat@cargill.com",
    updatedBy: "admin@cargill.com",
  };

  /** First client.query returns the locked rows; the UPDATE returns `updated`. */
  const setup = (locked: LockedRow[], updated: unknown[] = [{ userGuid: G1 }]) => {
    client.query
      .mockResolvedValueOnce(queryResult(locked))
      .mockResolvedValueOnce(queryResult(updated as { userGuid: string }[]));
  };
  const updateCall = () => client.query.mock.calls[1];

  it("locks the sysadmins plus the target row, in id order", async () => {
    setup([{ guid: G1, email: "virat@cargill.com", role: "user" }]);

    await editUserModel(input);

    const [sql, params] = client.query.mock.calls[0]!;
    expect(sql).toContain("WHERE  col_role = 'sysadmin' OR col_user_guid = $1");
    expect(sql).toContain("ORDER  BY col_user_id");
    expect(sql).toContain("FOR UPDATE");
    expect(params).toEqual([G1]);
  });

  it("returns USER_NOT_FOUND and does not update when the GUID does not exist", async () => {
    setup([{ guid: G2, email: "admin@cargill.com", role: "sysadmin" }]);

    await expect(editUserModel(input)).resolves.toEqual({ error: "USER_NOT_FOUND" });
    expect(client.query).toHaveBeenCalledTimes(1);
  });

  it("updates and returns the userGuid", async () => {
    setup([{ guid: G1, email: "virat@cargill.com", role: "user" }]);

    await expect(editUserModel(input)).resolves.toEqual({ userGuid: G1 });
    expect(updateCall()![0]).toContain("UPDATE gost.tbl_gost_app_user");
  });

  it("returns USER_NOT_FOUND when the row disappears before the UPDATE", async () => {
    setup([{ guid: G1, email: "virat@cargill.com", role: "user" }], []);

    await expect(editUserModel(input)).resolves.toEqual({ error: "USER_NOT_FOUND" });
  });

  describe("phone and role params", () => {
    it.each([
      ["omitted → keep", undefined, false, null],
      ["null → clear", null, true, null],
      ["empty → clear", "", true, null],
      ["a number → set", "+919876543210", true, "+919876543210"],
    ])("phoneNo %s", async (_label, phoneNo, setFlag, value) => {
      setup([{ guid: G1, email: "virat@cargill.com", role: "user" }]);

      await editUserModel({ ...input, phoneNo });

      const params = updateCall()![1] as unknown[];
      expect(params[3]).toBe(setFlag);
      expect(params[4]).toBe(value);
    });

    it("passes null for an omitted role (COALESCE keeps the current one)", async () => {
      setup([{ guid: G1, email: "virat@cargill.com", role: "user" }]);

      await editUserModel(input);

      expect((updateCall()![1] as unknown[])[6]).toBeNull();
    });

    it("passes the new role when given", async () => {
      setup([
        { guid: G1, email: "virat@cargill.com", role: "user" },
        { guid: G2, email: "admin@cargill.com", role: "sysadmin" },
      ]);

      await editUserModel({ ...input, role: "sysadmin" });

      expect((updateCall()![1] as unknown[])[6]).toBe("sysadmin");
    });
  });

  describe("own email", () => {
    const self = { guid: G1, email: "Virat@Cargill.com", role: "user" };

    it("returns CANNOT_EDIT_OWN_EMAIL when the caller changes their own email", async () => {
      setup([self]);

      await expect(
        editUserModel({ ...input, email: "new@cargill.com", requestedBy: "virat@cargill.com" }),
      ).resolves.toEqual({ error: "CANNOT_EDIT_OWN_EMAIL" });
      expect(client.query).toHaveBeenCalledTimes(1);
    });

    it("lets the caller edit their own record when the email only differs in case", async () => {
      setup([self]);

      await expect(
        editUserModel({ ...input, email: "VIRAT@cargill.com", requestedBy: "virat@CARGILL.com" }),
      ).resolves.toEqual({ userGuid: G1 });
    });

    it("lets a caller change someone else's email", async () => {
      setup([self]);

      await expect(
        editUserModel({ ...input, email: "new@cargill.com", requestedBy: "admin@cargill.com" }),
      ).resolves.toEqual({ userGuid: G1 });
    });

    it("skips the check when there is no caller (auth disabled)", async () => {
      setup([self]);

      await expect(editUserModel({ ...input, email: "new@cargill.com" })).resolves.toEqual({
        userGuid: G1,
      });
    });
  });

  describe("last sysadmin", () => {
    const onlyAdmin = [{ guid: G1, email: "virat@cargill.com", role: "sysadmin" }];

    it("returns LAST_SYSADMIN when demoting the only sysadmin", async () => {
      setup(onlyAdmin);

      await expect(editUserModel({ ...input, role: "user" })).resolves.toEqual({
        error: "LAST_SYSADMIN",
      });
      expect(client.query).toHaveBeenCalledTimes(1);
    });

    it("allows demoting a sysadmin when another one remains", async () => {
      setup([...onlyAdmin, { guid: G2, email: "b@cargill.com", role: "sysadmin" }]);

      await expect(editUserModel({ ...input, role: "user" })).resolves.toEqual({ userGuid: G1 });
    });

    it.each([
      ["role omitted", undefined],
      ["role stays sysadmin", "sysadmin"],
    ] as const)("allows editing the only sysadmin with %s", async (_label, role) => {
      setup(onlyAdmin);

      await expect(editUserModel({ ...input, role })).resolves.toEqual({ userGuid: G1 });
    });
  });

  describe("duplicates", () => {
    it.each([
      [EMAIL_UNIQUE, "EMAIL_EXISTS"],
      [NAME_UNIQUE, "USER_NAME_EXISTS"],
    ])("maps a unique violation on %s to %s", async (constraint, code) => {
      client.query
        .mockResolvedValueOnce(
          queryResult([{ guid: G1, email: "virat@cargill.com", role: "user" }]),
        )
        .mockRejectedValueOnce(pgError("23505", constraint));

      await expect(editUserModel(input)).resolves.toEqual({ error: code });
    });

    it("rethrows any other error", async () => {
      const err = pgError("40P01"); // deadlock
      client.query.mockRejectedValueOnce(err);

      await expect(editUserModel(input)).rejects.toBe(err);
    });
  });
});

// ─── deleteUsersModel ──────────────────────────────────────────────────────────

describe("deleteUsersModel", () => {
  /** First client.query returns the locked rows; the DELETE returns the deleted GUIDs. */
  const setup = (locked: LockedRow[], deleted: string[]) => {
    client.query
      .mockResolvedValueOnce(queryResult(locked))
      .mockResolvedValueOnce(queryResult(deleted.map((guid) => ({ guid }))));
  };
  const admin = (guid: string, email = `${guid.slice(0, 4)}@cargill.com`) => ({
    guid,
    email,
    role: "sysadmin",
  });
  const user = (guid: string, email = `${guid.slice(0, 4)}@cargill.com`) => ({
    guid,
    email,
    role: "user",
  });

  it("locks the sysadmins plus the targets with a uuid[] param", async () => {
    setup([admin(G1), user(G2)], [G2]);

    await deleteUsersModel({ userGuids: [G2] });

    const [sql, params] = client.query.mock.calls[0]!;
    expect(sql).toContain("col_user_guid = ANY($1::uuid[])");
    expect(sql).toContain("FOR UPDATE");
    expect(params).toEqual([[G2]]);
  });

  it("deletes the users and reports the result", async () => {
    setup([admin(G1), user(G2), user(G3)], [G2, G3]);

    await expect(deleteUsersModel({ userGuids: [G2, G3] })).resolves.toEqual({
      deletedCount: 2,
      deletedUserGuids: [G2, G3],
      notFoundUserGuids: [],
    });
  });

  it("skips GUIDs that do not exist and reports them", async () => {
    setup([admin(G1), user(G2)], [G2]);

    await expect(deleteUsersModel({ userGuids: [G2, G3] })).resolves.toEqual({
      deletedCount: 1,
      deletedUserGuids: [G2],
      notFoundUserGuids: [G3],
    });
    // Only existing targets are sent to DELETE.
    expect(client.query.mock.calls[1]![1]).toEqual([[G2]]);
  });

  it("returns USERS_NOT_FOUND when none of the GUIDs exist", async () => {
    setup([admin(G1)], []);

    await expect(deleteUsersModel({ userGuids: [G3] })).resolves.toEqual({
      error: "USERS_NOT_FOUND",
    });
    expect(client.query).toHaveBeenCalledTimes(1);
  });

  it("returns CANNOT_DELETE_SELF when the caller is in the list (case-insensitive)", async () => {
    setup([admin(G1), admin(G2, "Me@Cargill.com")], []);

    await expect(
      deleteUsersModel({ userGuids: [G2], requestedBy: "me@cargill.COM" }),
    ).resolves.toEqual({ error: "CANNOT_DELETE_SELF" });
    expect(client.query).toHaveBeenCalledTimes(1);
  });

  it("returns LAST_SYSADMIN when deleting every sysadmin", async () => {
    setup([admin(G1), admin(G2), user(G3)], []);

    await expect(deleteUsersModel({ userGuids: [G1, G2, G3] })).resolves.toEqual({
      error: "LAST_SYSADMIN",
    });
    expect(client.query).toHaveBeenCalledTimes(1);
  });

  it("allows deleting a sysadmin when another one remains", async () => {
    setup([admin(G1), admin(G2)], [G2]);

    await expect(deleteUsersModel({ userGuids: [G2] })).resolves.toMatchObject({ deletedCount: 1 });
  });

  it("propagates a DB error", async () => {
    client.query.mockRejectedValueOnce(new Error("db down"));

    await expect(deleteUsersModel({ userGuids: [G1] })).rejects.toThrow("db down");
  });
});
