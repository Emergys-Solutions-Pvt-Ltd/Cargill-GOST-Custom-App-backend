import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import {
  addUserSchema,
  deleteUsersSchema,
  editUserSchema,
  getUsersSchema,
} from "./rbac.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths, e.g. ["email", "phoneNo"] (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

const GUID = "3f2504e0-4f89-11d3-9a0c-0305e82c3301";
const validUser = {
  roleCode: "user",
  userName: "Virat Kohli",
  email: "virat@cargill.com",
  phoneNo: "+919876543210",
};

describe("addUserSchema", () => {
  it("accepts a valid user, trimming, lowercasing role/email and removing phone spaces", () => {
    const { error, value } = check(addUserSchema, {
      roleCode: " SysAdmin ",
      userName: "  Virat  ",
      email: " Virat@Cargill.COM ",
      phoneNo: "+91 98765 43210",
      extra: "dropped",
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      roleCode: "sysadmin",
      userName: "Virat",
      email: "virat@cargill.com",
      phoneNo: "+919876543210",
    });
  });

  it("requires every field", () => {
    expect(errorPaths(addUserSchema, {}).sort()).toEqual([
      "email",
      "phoneNo",
      "roleCode",
      "userName",
    ]);
  });

  it.each([
    ["an unknown role", { roleCode: "admin" }, "roleCode"],
    ["an empty role", { roleCode: "" }, "roleCode"],
    ["a null role", { roleCode: null }, "roleCode"],
    ["a blank user name", { userName: "   " }, "userName"],
    ["a 101-char user name", { userName: "a".repeat(101) }, "userName"],
    ["a numeric user name", { userName: 123 }, "userName"],
    ["an invalid email", { email: "not-an-email" }, "email"],
    ["an email over 320 chars", { email: `${"a".repeat(310)}@cargill.com` }, "email"],
    ["a 6-digit phone", { phoneNo: "123456" }, "phoneNo"],
    ["a 16-digit phone", { phoneNo: "1234567890123456" }, "phoneNo"],
    ["a phone with letters", { phoneNo: "98765abc10" }, "phoneNo"],
    ["a phone with dashes", { phoneNo: "98765-43210" }, "phoneNo"],
    ["a '+' not at the start", { phoneNo: "91+9876543210" }, "phoneNo"],
  ])("rejects %s", (_label, change, field) => {
    expect(errorPaths(addUserSchema, { ...validUser, ...change })).toEqual([field]);
  });

  it("accepts a 100-char user name and phones of 7 and 15 digits", () => {
    expect(errorPaths(addUserSchema, { ...validUser, userName: "a".repeat(100) })).toEqual([]);
    expect(errorPaths(addUserSchema, { ...validUser, phoneNo: "1234567" })).toEqual([]);
    expect(errorPaths(addUserSchema, { ...validUser, phoneNo: "+123456789012345" })).toEqual([]);
  });

  it("shows a readable phone message", () => {
    const { error } = check(addUserSchema, { ...validUser, phoneNo: "12" });

    expect(error?.details[0]?.message).toBe(
      "Mobile number must be 7–15 digits, optionally starting with +",
    );
  });
});

describe("getUsersSchema", () => {
  it("fills defaults: page 1, pageSize 8, newest first", () => {
    expect(check(getUsersSchema, {}).value).toEqual({
      page: 1,
      pageSize: 8,
      sortBy: "createdAt",
      sortOrder: "desc",
    });
  });

  it("defaults sortOrder to asc for any column other than createdAt", () => {
    expect(check(getUsersSchema, { sortBy: "userName" }).value.sortOrder).toBe("asc");
  });

  it("keeps an explicit sortOrder, case-insensitively", () => {
    expect(check(getUsersSchema, { sortBy: "createdAt", sortOrder: " ASC " }).value.sortOrder).toBe(
      "asc",
    );
    expect(check(getUsersSchema, { sortBy: "email", sortOrder: "DESC" }).value.sortOrder).toBe(
      "desc",
    );
  });

  it.each(["", null, "   "])("allows an empty search %j", (search) => {
    expect(check(getUsersSchema, { search }).error).toBeUndefined();
  });

  it("converts numeric strings for page and pageSize", () => {
    expect(check(getUsersSchema, { page: "2", pageSize: "20" }).value).toMatchObject({
      page: 2,
      pageSize: 20,
    });
  });

  it.each([
    ["page 0", { page: 0 }, "page"],
    ["a negative page", { page: -1 }, "page"],
    ["a decimal page", { page: 1.5 }, "page"],
    ["a text page", { page: "abc" }, "page"],
    ["pageSize 0", { pageSize: 0 }, "pageSize"],
    ["pageSize 101", { pageSize: 101 }, "pageSize"],
    ["an unknown sortBy", { sortBy: "password" }, "sortBy"],
    ["an SQL injection in sortBy", { sortBy: "col_role; DROP TABLE x" }, "sortBy"],
    ["an unknown sortOrder", { sortOrder: "up" }, "sortOrder"],
    ["a search over 100 chars", { search: "a".repeat(101) }, "search"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getUsersSchema, body)).toEqual([field]);
  });
});

describe("editUserSchema", () => {
  const validEdit = { userGuid: GUID, userName: "Virat", email: "virat@cargill.com" };

  it("accepts a minimal edit and lowercases the GUID", () => {
    const { error, value } = check(editUserSchema, { ...validEdit, userGuid: GUID.toUpperCase() });

    expect(error).toBeUndefined();
    expect(value).toEqual(validEdit);
  });

  it("leaves roleCode and phoneNo out when not sent (keep current values)", () => {
    const { value } = check(editUserSchema, validEdit);

    expect(value).not.toHaveProperty("roleCode");
    expect(value).not.toHaveProperty("phoneNo");
  });

  it.each([
    ["an empty string", ""],
    ["null", null],
  ])("allows phoneNo as %s (clears it)", (_label, phoneNo) => {
    expect(check(editUserSchema, { ...validEdit, phoneNo }).error).toBeUndefined();
  });

  it.each([
    ["a missing userGuid", { userGuid: undefined }, "userGuid"],
    ["a non-GUID", { userGuid: "12345" }, "userGuid"],
    ["a braced GUID", { userGuid: `{${GUID}}` }, "userGuid"],
    ["a GUID without hyphens", { userGuid: GUID.replace(/-/g, "") }, "userGuid"],
    ["an unknown role", { roleCode: "superuser" }, "roleCode"],
    ["a missing userName", { userName: undefined }, "userName"],
    ["a missing email", { email: undefined }, "email"],
    ["a bad phone", { phoneNo: "12" }, "phoneNo"],
  ])("rejects %s", (_label, change, field) => {
    expect(errorPaths(editUserSchema, { ...validEdit, ...change })).toEqual([field]);
  });
});

describe("deleteUsersSchema", () => {
  it("accepts 1 to 100 GUIDs, lowercased", () => {
    const { error, value } = check(deleteUsersSchema, { userGuids: [GUID.toUpperCase()] });

    expect(error).toBeUndefined();
    expect(value.userGuids).toEqual([GUID]);
  });

  it("accepts exactly 100 GUIDs", () => {
    const userGuids = Array.from(
      { length: 100 },
      (_, i) => `3f2504e0-4f89-11d3-9a0c-${String(i).padStart(12, "0")}`,
    );
    expect(check(deleteUsersSchema, { userGuids }).error).toBeUndefined();
  });

  it.each([
    ["a missing list", {}, "userGuids is required"],
    ["an empty list", { userGuids: [] }, "Select at least one user to delete"],
    [
      "the same GUID twice in different case",
      { userGuids: [GUID, GUID.toUpperCase()] },
      "userGuids contains the same user more than once",
    ],
  ])("rejects %s", (_label, body, message) => {
    expect(check(deleteUsersSchema, body).error?.details[0]?.message.replace(/"/g, "")).toBe(
      message,
    );
  });

  it("rejects 101 GUIDs", () => {
    const userGuids = Array.from(
      { length: 101 },
      (_, i) => `3f2504e0-4f89-11d3-9a0c-${String(i).padStart(12, "0")}`,
    );
    expect(errorPaths(deleteUsersSchema, { userGuids })).toEqual(["userGuids"]);
  });

  it("rejects a non-GUID entry, pointing at its index", () => {
    expect(errorPaths(deleteUsersSchema, { userGuids: [GUID, "abc"] })).toEqual(["userGuids.1"]);
  });

  it("rejects a single string instead of a list", () => {
    expect(errorPaths(deleteUsersSchema, { userGuids: GUID })).toEqual(["userGuids"]);
  });
});
