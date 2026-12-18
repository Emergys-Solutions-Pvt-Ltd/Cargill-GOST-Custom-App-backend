import { beforeEach, describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes, queryResult } from "../test/helpers.js";
import type { AuthUser } from "../types/auth.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const { authorize, clearRoleCache, getRoleCodeByEmail, getUserIdByEmail } =
  await import("./authorize.middleware.js");

// The role/userId caches live for the whole file, so every test uses its own email.
let emailCounter = 0;
const uniqueEmail = () => `user${++emailCounter}@cargill.com`;

const runAuthorize = async (email: string | undefined, ...roles: string[]) => {
  const req = mockReq(email ? { user: { email } as AuthUser } : {});
  const { res, sendResponse } = mockRes();
  const next = mockNext();
  authorize(...roles)(req, res, next);
  await flushPromises();
  return { sendResponse, next };
};

describe("getRoleCodeByEmail", () => {
  it("returns the role from the DB, looking the email up case-insensitively with a bound param", async () => {
    query.mockResolvedValue(queryResult([{ roleCode: "sysadmin" }]));

    await expect(getRoleCodeByEmail("Admin@Cargill.com")).resolves.toBe("sysadmin");

    const [sql, params] = query.mock.calls[0]!;
    expect(sql).toContain("gost.tbl_gost_app_user");
    expect(sql).toContain("LOWER(col_email) = LOWER($1)");
    expect(params).toEqual(["Admin@Cargill.com"]);
  });

  it("serves the second call from the cache, whatever the email's case", async () => {
    const email = uniqueEmail();
    query.mockResolvedValue(queryResult([{ roleCode: "user" }]));

    await getRoleCodeByEmail(email);
    await expect(getRoleCodeByEmail(email.toUpperCase())).resolves.toBe("user");

    expect(query).toHaveBeenCalledTimes(1);
  });

  it("goes back to the DB after the 60-minute cache expires", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-18T10:00:00Z"));
    const email = uniqueEmail();
    query.mockResolvedValue(queryResult([{ roleCode: "user" }]));

    await getRoleCodeByEmail(email);
    vi.setSystemTime(new Date("2026-12-18T10:59:59Z"));
    await getRoleCodeByEmail(email);
    expect(query).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date("2026-12-18T11:00:00Z"));
    await getRoleCodeByEmail(email);
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("returns null for an unknown user and does not cache it", async () => {
    const email = uniqueEmail();
    query.mockResolvedValue(queryResult([]));

    await expect(getRoleCodeByEmail(email)).resolves.toBeNull();
    await expect(getRoleCodeByEmail(email)).resolves.toBeNull();

    expect(query).toHaveBeenCalledTimes(2);
  });

  it("clearRoleCache forces the next call to read the DB again", async () => {
    const email = uniqueEmail();
    query.mockResolvedValue(queryResult([{ roleCode: "user" }]));

    await getRoleCodeByEmail(email);
    clearRoleCache(email.toUpperCase());
    await getRoleCodeByEmail(email);

    expect(query).toHaveBeenCalledTimes(2);
  });
});

describe("getUserIdByEmail", () => {
  it("returns the user id as text and caches it", async () => {
    const email = uniqueEmail();
    query.mockResolvedValue(queryResult([{ userId: "42" }]));

    await expect(getUserIdByEmail(email)).resolves.toBe("42");
    await expect(getUserIdByEmail(email)).resolves.toBe("42");

    expect(query).toHaveBeenCalledTimes(1);
    expect(query.mock.calls[0]![0]).toContain("col_user_id::text");
  });

  it("returns null for an unknown user", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(getUserIdByEmail(uniqueEmail())).resolves.toBeNull();
  });
});

describe("authorize middleware", () => {
  beforeEach(() => {
    query.mockResolvedValue(queryResult([{ roleCode: "user" }]));
  });

  it("returns 401 when authenticateJwt did not set req.user.email", async () => {
    const { sendResponse, next } = await runAuthorize(undefined, "user");

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
    expect(next).not.toHaveBeenCalled();
    expect(query).not.toHaveBeenCalled();
  });

  it("returns 403 when the user is not in the users table", async () => {
    query.mockResolvedValue(queryResult([]));

    const { sendResponse, next } = await runAuthorize(uniqueEmail(), "user");

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.forbidden);
    expect(next).not.toHaveBeenCalled();
  });

  it("returns 403 when the user's role is not allowed", async () => {
    const { sendResponse, next } = await runAuthorize(uniqueEmail(), "sysadmin");

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.forbidden);
    expect(next).not.toHaveBeenCalled();
  });

  it("calls next when the role is allowed", async () => {
    const { sendResponse, next } = await runAuthorize(uniqueEmail(), "sysadmin", "user");

    expect(next).toHaveBeenCalledWith();
    expect(sendResponse).not.toHaveBeenCalled();
  });

  it("compares roles case-insensitively on both sides", async () => {
    query.mockResolvedValue(queryResult([{ roleCode: "SysAdmin" }]));

    const { next } = await runAuthorize(uniqueEmail(), "SYSADMIN");

    expect(next).toHaveBeenCalledWith();
  });

  it("passes a DB error to the error handler", async () => {
    const dbError = new Error("ECONNRESET");
    query.mockRejectedValue(dbError);

    const { next } = await runAuthorize(uniqueEmail(), "user");

    expect(next).toHaveBeenCalledWith(dbError);
  });
});
