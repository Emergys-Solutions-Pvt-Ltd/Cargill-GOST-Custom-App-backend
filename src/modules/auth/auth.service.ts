import {
  addLastLoginModel,
  deleteExpiredRevokedTokensModel,
  getRevokedTokenExpiryModel,
  getUserByEmailModel,
  revokeTokenModel,
  updateLanguageModel,
} from "./auth.model.js";
import type {
  Language,
  LanguagePreference,
  RevokeTokenInput,
  UserProfileRow,
} from "./auth.types.js";
import logger from "../../utils/logger.js";

/**
 * Retrieves active user details by email.
 * Returns null if user not found or is inactive.
 */
export const getUserByEmailService = async (email: string): Promise<UserProfileRow | null> =>
  (await getUserByEmailModel(email)) ?? null;

export const addLastLoginService = async (email: string): Promise<void> => {
  await addLastLoginModel(email);
};

/** Saves the user's UI language; null if the email is not a registered user. */
export const updateLanguageService = async (
  email: string,
  language: Language,
): Promise<LanguagePreference | null> => (await updateLanguageModel(email, language)) ?? null;

// ─── Logout / token revocation ─────────────────────────────────────────────────
// Every authenticated request asks whether its token was logged out. Two in-memory caches keep
// that from costing a DB round trip each time:
//  - revoked: token hash → expiry (ms). Filled on logout and on a DB hit; a revoked token stays
//    revoked, so these entries are trusted until the token expires.
//  - notRevoked: token hash → when the DB said "not revoked" (ms). Trusted for a short time
//    only, because another API instance may log the token out meanwhile.

/** How long a "not revoked" answer is reused. A logout on another instance applies within this. */
export const NOT_REVOKED_TTL_MS = 30 * 1000;
/** Used when a token has no exp claim (Azure AD tokens always have one). */
const DEFAULT_TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1000;
/** Above this many entries, expired entries are dropped (and the short-lived cache cleared). */
const MAX_CACHE_ENTRIES = 10_000;

const revoked = new Map<string, number>();
const notRevoked = new Map<string, number>();

const pruneCaches = (now: number): void => {
  if (revoked.size > MAX_CACHE_ENTRIES) {
    for (const [hash, expiresAt] of revoked) if (expiresAt <= now) revoked.delete(hash);
  }
  if (notRevoked.size > MAX_CACHE_ENTRIES) notRevoked.clear();
};

/** Empties both caches (tests). */
export const clearTokenRevocationCache = (): void => {
  revoked.clear();
  notRevoked.clear();
};

/**
 * Logs a token out: stores its hash until the token's own expiry, so authenticateJwt refuses it
 * from now on. Expired rows are cleaned up first; a failed cleanup does not stop the logout.
 */
export const revokeTokenService = async ({
  tokenHash,
  email,
  exp,
}: RevokeTokenInput): Promise<void> => {
  const now = Date.now();
  const expiresAt = typeof exp === "number" ? exp * 1000 : now + DEFAULT_TOKEN_LIFETIME_MS;

  try {
    await deleteExpiredRevokedTokensModel();
  } catch (err) {
    logger.warn({ err }, "logout: could not delete expired revoked tokens");
  }

  await revokeTokenModel(tokenHash, email, new Date(expiresAt));

  notRevoked.delete(tokenHash);
  revoked.set(tokenHash, expiresAt);
  pruneCaches(now);
};

/** True when the token with this hash was logged out (and has not expired yet). */
export const isTokenRevokedService = async (tokenHash: string): Promise<boolean> => {
  const now = Date.now();

  const revokedUntil = revoked.get(tokenHash);
  if (revokedUntil !== undefined) {
    if (revokedUntil > now) return true;
    revoked.delete(tokenHash);
  }

  const checkedAt = notRevoked.get(tokenHash);
  if (checkedAt !== undefined && now - checkedAt < NOT_REVOKED_TTL_MS) return false;

  const expiresAt = await getRevokedTokenExpiryModel(tokenHash);
  if (expiresAt) {
    notRevoked.delete(tokenHash);
    revoked.set(tokenHash, expiresAt.getTime());
  } else {
    notRevoked.set(tokenHash, now);
  }
  pruneCaches(now);
  return expiresAt !== undefined;
};
