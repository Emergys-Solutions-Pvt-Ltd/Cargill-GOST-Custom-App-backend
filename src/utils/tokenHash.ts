import { createHash } from "node:crypto";

/**
 * SHA-256 (hex, 64 chars) of a bearer token. Logged-out tokens are stored and looked up by this
 * hash, so the token itself is never written to the database.
 */
export const hashToken = (token: string): string =>
  createHash("sha256").update(token, "utf8").digest("hex");

export default hashToken;
