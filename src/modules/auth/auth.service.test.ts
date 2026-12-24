import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserProfileRow } from "./auth.types.js";

vi.mock("./auth.model.js", () => ({
  addLastLoginModel: vi.fn(),
  deleteExpiredRevokedTokensModel: vi.fn(),
  getRevokedTokenExpiryModel: vi.fn(),
  getUserByEmailModel: vi.fn(),
  revokeTokenModel: vi.fn(),
  updateLanguageModel: vi.fn(),
}));

const model = await import("./auth.model.js");
const {
  NOT_REVOKED_TTL_MS,
  addLastLoginService,
  clearTokenRevocationCache,
  getUserByEmailService,
  isTokenRevokedService,
  revokeTokenService,
  updateLanguageService,
} = await import("./auth.service.js");

const EMAIL = "virat@cargill.com";

describe("getUserByEmailService", () => {
  it("returns the model's profile", async () => {
    const profile: UserProfileRow = {
      userId: "7",
      userName: "Virat",
      roleCode: "user",
      roleName: "user",
      language: "en",
    };
    vi.mocked(model.getUserByEmailModel).mockResolvedValue(profile);

    await expect(getUserByEmailService(EMAIL)).resolves.toBe(profile);
    expect(model.getUserByEmailModel).toHaveBeenCalledWith(EMAIL);
  });

  it("returns null when the user is not found", async () => {
    vi.mocked(model.getUserByEmailModel).mockResolvedValue(undefined);

    await expect(getUserByEmailService(EMAIL)).resolves.toBeNull();
  });

  it("propagates model errors", async () => {
    const err = new Error("db down");
    vi.mocked(model.getUserByEmailModel).mockRejectedValue(err);

    await expect(getUserByEmailService(EMAIL)).rejects.toBe(err);
  });
});

describe("addLastLoginService", () => {
  it("stamps the last login and resolves with nothing", async () => {
    vi.mocked(model.addLastLoginModel).mockResolvedValue({ userGuid: "g" });

    await expect(addLastLoginService(EMAIL)).resolves.toBeUndefined();
    expect(model.addLastLoginModel).toHaveBeenCalledWith(EMAIL);
  });

  it("resolves even when no row was updated", async () => {
    vi.mocked(model.addLastLoginModel).mockResolvedValue(undefined);

    await expect(addLastLoginService(EMAIL)).resolves.toBeUndefined();
  });

  it("propagates model errors", async () => {
    const err = new Error("db down");
    vi.mocked(model.addLastLoginModel).mockRejectedValue(err);

    await expect(addLastLoginService(EMAIL)).rejects.toBe(err);
  });
});

describe("updateLanguageService", () => {
  it("passes email and language to the model and returns the saved preference", async () => {
    vi.mocked(model.updateLanguageModel).mockResolvedValue({ language: "es" });

    await expect(updateLanguageService(EMAIL, "es")).resolves.toEqual({ language: "es" });
    expect(model.updateLanguageModel).toHaveBeenCalledWith(EMAIL, "es");
  });

  it("returns null when the email is not a registered user", async () => {
    vi.mocked(model.updateLanguageModel).mockResolvedValue(undefined);

    await expect(updateLanguageService(EMAIL, "en")).resolves.toBeNull();
  });

  it("propagates model errors", async () => {
    const err = new Error("db down");
    vi.mocked(model.updateLanguageModel).mockRejectedValue(err);

    await expect(updateLanguageService(EMAIL, "en")).rejects.toBe(err);
  });
});

// ─── Logout / token revocation ─────────────────────────────────────────────────

const HASH = "a".repeat(64);
const OTHER_HASH = "b".repeat(64);
const NOW = new Date("2026-12-24T10:00:00Z").getTime();
/** exp claim (seconds) one hour from NOW. */
const EXP = NOW / 1000 + 3600;

describe("revokeTokenService", () => {
  beforeEach(() => {
    clearTokenRevocationCache();
    vi.useFakeTimers({ now: NOW });
  });

  it("stores the token hash until the token's exp, after deleting expired rows", async () => {
    await revokeTokenService({ tokenHash: HASH, email: EMAIL, exp: EXP });

    expect(model.deleteExpiredRevokedTokensModel).toHaveBeenCalledTimes(1);
    expect(model.revokeTokenModel).toHaveBeenCalledWith(HASH, EMAIL, new Date(EXP * 1000));
    expect(
      vi.mocked(model.deleteExpiredRevokedTokensModel).mock.invocationCallOrder[0],
    ).toBeLessThan(vi.mocked(model.revokeTokenModel).mock.invocationCallOrder[0]!);
  });

  it("keeps the token 24 hours when it has no exp claim", async () => {
    await revokeTokenService({ tokenHash: HASH, email: EMAIL });

    expect(model.revokeTokenModel).toHaveBeenCalledWith(
      HASH,
      EMAIL,
      new Date(NOW + 24 * 60 * 60 * 1000),
    );
  });

  it("still logs out when the cleanup of expired rows fails", async () => {
    vi.mocked(model.deleteExpiredRevokedTokensModel).mockRejectedValue(new Error("timeout"));

    await expect(revokeTokenService({ tokenHash: HASH, email: EMAIL, exp: EXP })).resolves.toBe(
      undefined,
    );
    expect(model.revokeTokenModel).toHaveBeenCalled();
  });

  it("propagates a failed insert, and the token is not treated as logged out", async () => {
    const err = new Error("relation does not exist");
    vi.mocked(model.revokeTokenModel).mockRejectedValue(err);

    await expect(revokeTokenService({ tokenHash: HASH, email: EMAIL, exp: EXP })).rejects.toBe(err);
    vi.mocked(model.getRevokedTokenExpiryModel).mockResolvedValue(undefined);
    await expect(isTokenRevokedService(HASH)).resolves.toBe(false);
  });

  it("makes the token revoked on this instance at once, without asking the DB", async () => {
    await revokeTokenService({ tokenHash: HASH, email: EMAIL, exp: EXP });

    await expect(isTokenRevokedService(HASH)).resolves.toBe(true);
    expect(model.getRevokedTokenExpiryModel).not.toHaveBeenCalled();
  });

  it("overrides a cached 'not revoked' answer for the same token", async () => {
    vi.mocked(model.getRevokedTokenExpiryModel).mockResolvedValue(undefined);
    await expect(isTokenRevokedService(HASH)).resolves.toBe(false);

    await revokeTokenService({ tokenHash: HASH, email: EMAIL, exp: EXP });

    await expect(isTokenRevokedService(HASH)).resolves.toBe(true);
  });
});

describe("isTokenRevokedService", () => {
  beforeEach(() => {
    clearTokenRevocationCache();
    vi.useFakeTimers({ now: NOW });
  });

  it("returns false for a token that was never logged out", async () => {
    vi.mocked(model.getRevokedTokenExpiryModel).mockResolvedValue(undefined);

    await expect(isTokenRevokedService(HASH)).resolves.toBe(false);
    expect(model.getRevokedTokenExpiryModel).toHaveBeenCalledWith(HASH);
  });

  it("returns true for a token logged out on another instance (found in the DB)", async () => {
    vi.mocked(model.getRevokedTokenExpiryModel).mockResolvedValue(new Date(EXP * 1000));

    await expect(isTokenRevokedService(HASH)).resolves.toBe(true);
  });

  it("caches a revoked token until it expires", async () => {
    vi.mocked(model.getRevokedTokenExpiryModel).mockResolvedValue(new Date(EXP * 1000));
    await isTokenRevokedService(HASH);

    vi.setSystemTime(EXP * 1000 - 1);
    await expect(isTokenRevokedService(HASH)).resolves.toBe(true);
    expect(model.getRevokedTokenExpiryModel).toHaveBeenCalledTimes(1);

    // Expired: asks the DB again (which no longer lists it).
    vi.mocked(model.getRevokedTokenExpiryModel).mockResolvedValue(undefined);
    vi.setSystemTime(EXP * 1000);
    await expect(isTokenRevokedService(HASH)).resolves.toBe(false);
    expect(model.getRevokedTokenExpiryModel).toHaveBeenCalledTimes(2);
  });

  it("reuses a 'not revoked' answer only for NOT_REVOKED_TTL_MS", async () => {
    vi.mocked(model.getRevokedTokenExpiryModel).mockResolvedValue(undefined);
    await isTokenRevokedService(HASH);

    vi.setSystemTime(NOW + NOT_REVOKED_TTL_MS - 1);
    await expect(isTokenRevokedService(HASH)).resolves.toBe(false);
    expect(model.getRevokedTokenExpiryModel).toHaveBeenCalledTimes(1);

    // Logged out elsewhere meanwhile: seen once the short cache runs out.
    vi.mocked(model.getRevokedTokenExpiryModel).mockResolvedValue(new Date(EXP * 1000));
    vi.setSystemTime(NOW + NOT_REVOKED_TTL_MS);
    await expect(isTokenRevokedService(HASH)).resolves.toBe(true);
    expect(model.getRevokedTokenExpiryModel).toHaveBeenCalledTimes(2);
  });

  it("caches each token separately", async () => {
    await revokeTokenService({ tokenHash: HASH, email: EMAIL, exp: EXP });
    vi.mocked(model.getRevokedTokenExpiryModel).mockResolvedValue(undefined);

    await expect(isTokenRevokedService(OTHER_HASH)).resolves.toBe(false);
    await expect(isTokenRevokedService(HASH)).resolves.toBe(true);
  });

  it("propagates a DB error and caches nothing", async () => {
    const err = new Error("db down");
    vi.mocked(model.getRevokedTokenExpiryModel).mockRejectedValue(err);

    await expect(isTokenRevokedService(HASH)).rejects.toBe(err);

    vi.mocked(model.getRevokedTokenExpiryModel).mockResolvedValue(new Date(EXP * 1000));
    await expect(isTokenRevokedService(HASH)).resolves.toBe(true);
  });
});
