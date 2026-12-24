import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type { Language, LanguagePreference, UserProfileRow } from "./auth.types.js";

/**
 * Profile columns from the GOST user table. GOST keeps the role on the user row
 * ('sysadmin' | 'user') and has no role table, so roleName repeats the role code.
 */
const userProfileColumns = (gostSchema: string): string => `
    SELECT col_user_id::text AS "userId",
           col_user_name     AS "userName",
           col_role          AS "roleCode",
           col_role          AS "roleName",
           col_language      AS "language"
    FROM   ${gostSchema}.tbl_gost_app_user`;

/**
 * Fetches a single user by email (case-insensitive).
 * Returns undefined if not found.
 */
export const getUserByEmailModel = async (email: string): Promise<UserProfileRow | undefined> => {
  const { gostSchema } = getConfig();
  const query = `${userProfileColumns(gostSchema)}
    WHERE LOWER(col_email) = LOWER($1)
    LIMIT 1
  `;

  const result = await getPool().query<UserProfileRow>(query, [email]);
  return result.rows[0];
};

/** Stamps the user's last login time. */
export const addLastLoginModel = async (
  email: string,
): Promise<Record<string, unknown> | undefined> => {
  const { gostSchema } = getConfig();
  const query = `
    UPDATE ${gostSchema}.tbl_gost_app_user
    SET    col_last_login_at = NOW()
    WHERE  LOWER(col_email) = LOWER($1)
    RETURNING col_user_guid AS "userGuid", col_last_login_at AS "lastLoginAt";
   `;

  const result = await getPool().query<Record<string, unknown>>(query, [email]);
  return result.rows[0];
};

/**
 * Saves the UI language of the user with this email (case-insensitive).
 * Returns undefined if no user has that email. Like the last-login stamp this is the user's
 * own setting, so col_updated_by / col_updated_at (the audit of admin edits) are not touched.
 */
export const updateLanguageModel = async (
  email: string,
  language: Language,
): Promise<LanguagePreference | undefined> => {
  const { gostSchema } = getConfig();
  const result = await getPool().query<LanguagePreference>(
    `UPDATE ${gostSchema}.tbl_gost_app_user
     SET    col_language = $2
     WHERE  LOWER(col_email) = LOWER($1)
     RETURNING col_language AS "language"`,
    [email, language],
  );
  return result.rows[0];
};

/**
 * Lists a logged-out token (by hash) until its expiry. Logging out twice with the same token
 * keeps the first row.
 */
export const revokeTokenModel = async (
  tokenHash: string,
  email: string,
  expiresAt: Date,
): Promise<void> => {
  const { gostSchema } = getConfig();
  await getPool().query(
    `INSERT INTO ${gostSchema}.tbl_gost_revoked_token (col_token_hash, col_email, col_expires_at)
     VALUES ($1, $2, $3)
     ON CONFLICT (col_token_hash) DO NOTHING`,
    [tokenHash, email, expiresAt],
  );
};

/**
 * When the token with this hash was logged out and has not expired yet, returns its expiry;
 * otherwise undefined.
 */
export const getRevokedTokenExpiryModel = async (tokenHash: string): Promise<Date | undefined> => {
  const { gostSchema } = getConfig();
  const result = await getPool().query<{ expiresAt: Date }>(
    `SELECT col_expires_at AS "expiresAt"
     FROM   ${gostSchema}.tbl_gost_revoked_token
     WHERE  col_token_hash = $1
     AND    col_expires_at > NOW()
     LIMIT  1`,
    [tokenHash],
  );
  return result.rows[0]?.expiresAt;
};

/** Removes rows of tokens that have expired anyway (they would be refused by jwt.verify). */
export const deleteExpiredRevokedTokensModel = async (): Promise<number> => {
  const { gostSchema } = getConfig();
  const result = await getPool().query(
    `DELETE FROM ${gostSchema}.tbl_gost_revoked_token WHERE col_expires_at <= NOW()`,
  );
  return result.rowCount ?? 0;
};
