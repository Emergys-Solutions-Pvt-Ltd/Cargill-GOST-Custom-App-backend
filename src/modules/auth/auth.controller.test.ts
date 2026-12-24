import type { RequestHandler } from "express";
import { describe, expect, it, vi } from "vitest";
import { MESSAGES } from "../../constants/message.constants.js";
import { flushPromises, mockNext, mockReq, mockRes } from "../../test/helpers.js";
import type { AuthUser } from "../../types/auth.js";
import type { UpdateLanguageBody, UserProfileRow } from "./auth.types.js";

vi.mock("./auth.service.js", () => ({
  addLastLoginService: vi.fn(),
  getUserByEmailService: vi.fn(),
  revokeTokenService: vi.fn(),
  updateLanguageService: vi.fn(),
}));

const service = await import("./auth.service.js");
const { logout, updateLanguage, verifyUserAccess } = await import("./auth.controller.js");

const EMAIL = "virat@cargill.com";

const call = async (handler: RequestHandler, body: unknown, user?: Partial<AuthUser>) => {
  const req = mockReq({ body, ...(user ? { user: user as AuthUser } : {}) });
  const { res, sendResponse } = mockRes();
  const next = mockNext();
  handler(req, res, next);
  await flushPromises();
  return { sendResponse, next };
};

// ─── verifyUserAccess ──────────────────────────────────────────────────────────

describe("verifyUserAccess", () => {
  const profile: UserProfileRow = {
    userId: "7",
    userName: "Virat",
    roleCode: "sysadmin",
    roleName: "sysadmin",
    language: "es",
  };

  it("returns the profile and stamps the last login", async () => {
    vi.mocked(service.getUserByEmailService).mockResolvedValue(profile);
    vi.mocked(service.addLastLoginService).mockResolvedValue();

    const { sendResponse, next } = await call(verifyUserAccess, {}, { email: EMAIL });

    expect(service.getUserByEmailService).toHaveBeenCalledWith(EMAIL);
    expect(service.addLastLoginService).toHaveBeenCalledWith(EMAIL);
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.accessVerified, profile);
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    ["no req.user (auth disabled)", undefined],
    ["a user without email", {}],
    ["an empty email", { email: "" }],
  ])("sends 401 for %s without calling the service", async (_label, user) => {
    const { sendResponse } = await call(verifyUserAccess, {}, user);

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
    expect(MESSAGES.unauthorized.statusCode).toBe(401);
    expect(service.getUserByEmailService).not.toHaveBeenCalled();
    expect(service.addLastLoginService).not.toHaveBeenCalled();
  });

  it("sends 403 and does not stamp a login when the user is not registered", async () => {
    vi.mocked(service.getUserByEmailService).mockResolvedValue(null);

    const { sendResponse } = await call(verifyUserAccess, {}, { email: EMAIL });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.forbidden);
    expect(MESSAGES.forbidden.statusCode).toBe(403);
    expect(service.addLastLoginService).not.toHaveBeenCalled();
  });

  it("ignores any body fields (email only comes from the token)", async () => {
    vi.mocked(service.getUserByEmailService).mockResolvedValue(profile);
    vi.mocked(service.addLastLoginService).mockResolvedValue();

    await call(verifyUserAccess, { email: "other@cargill.com" }, { email: EMAIL });

    expect(service.getUserByEmailService).toHaveBeenCalledWith(EMAIL);
  });

  it("passes a lookup crash to the error handler", async () => {
    const err = new Error("db down");
    vi.mocked(service.getUserByEmailService).mockRejectedValue(err);

    const { sendResponse, next } = await call(verifyUserAccess, {}, { email: EMAIL });

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });

  it("passes a last-login crash to the error handler", async () => {
    const err = new Error("db down");
    vi.mocked(service.getUserByEmailService).mockResolvedValue(profile);
    vi.mocked(service.addLastLoginService).mockRejectedValue(err);

    const { sendResponse, next } = await call(verifyUserAccess, {}, { email: EMAIL });

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});

// ─── updateLanguage ────────────────────────────────────────────────────────────

describe("updateLanguage", () => {
  const body: UpdateLanguageBody = { language: "es" };
  const handler = updateLanguage;

  it("saves the language for the token's user and returns it", async () => {
    vi.mocked(service.updateLanguageService).mockResolvedValue({ language: "es" });

    const { sendResponse, next } = await call(handler, body, { email: EMAIL });

    expect(service.updateLanguageService).toHaveBeenCalledWith(EMAIL, "es");
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.languageUpdated, { language: "es" });
    expect(next).not.toHaveBeenCalled();
  });

  it.each([
    ["no req.user (auth disabled)", undefined],
    ["a user without email", {}],
    ["an empty email", { email: "" }],
  ])("sends 401 for %s without calling the service", async (_label, user) => {
    const { sendResponse } = await call(handler, body, user);

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
    expect(service.updateLanguageService).not.toHaveBeenCalled();
  });

  it("sends 403 when the email is not a registered user", async () => {
    vi.mocked(service.updateLanguageService).mockResolvedValue(null);

    const { sendResponse } = await call(handler, body, { email: EMAIL });

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.forbidden);
  });

  it("passes a service crash to the error handler", async () => {
    const err = new Error("db down");
    vi.mocked(service.updateLanguageService).mockRejectedValue(err);

    const { sendResponse, next } = await call(handler, body, { email: EMAIL });

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});

// ─── logout ────────────────────────────────────────────────────────────────────

describe("logout", () => {
  const HASH = "d".repeat(64);
  const EXP = 1_798_000_000;

  it("revokes the request's token and sends loggedOut", async () => {
    vi.mocked(service.revokeTokenService).mockResolvedValue();

    const { sendResponse, next } = await call(
      logout,
      {},
      { email: EMAIL, tokenHash: HASH, exp: EXP },
    );

    expect(service.revokeTokenService).toHaveBeenCalledWith({
      tokenHash: HASH,
      email: EMAIL,
      exp: EXP,
    });
    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.loggedOut);
    expect(MESSAGES.loggedOut.statusCode).toBe(200);
    expect(next).not.toHaveBeenCalled();
  });

  it("passes no exp when the token has none", async () => {
    vi.mocked(service.revokeTokenService).mockResolvedValue();

    await call(logout, {}, { email: EMAIL, tokenHash: HASH });

    expect(service.revokeTokenService).toHaveBeenCalledWith({
      tokenHash: HASH,
      email: EMAIL,
      exp: undefined,
    });
  });

  it.each([
    ["no req.user (auth disabled)", undefined],
    ["a user without email", { tokenHash: HASH }],
    ["a user without tokenHash", { email: EMAIL }],
    ["an empty tokenHash", { email: EMAIL, tokenHash: "" }],
  ])("sends 401 for %s without revoking anything", async (_label, user) => {
    const { sendResponse } = await call(logout, {}, user);

    expect(sendResponse).toHaveBeenCalledWith(MESSAGES.unauthorized);
    expect(service.revokeTokenService).not.toHaveBeenCalled();
  });

  it("passes a service crash to the error handler", async () => {
    const err = new Error("db down");
    vi.mocked(service.revokeTokenService).mockRejectedValue(err);

    const { sendResponse, next } = await call(logout, {}, { email: EMAIL, tokenHash: HASH });

    expect(next).toHaveBeenCalledWith(err);
    expect(sendResponse).not.toHaveBeenCalled();
  });
});
