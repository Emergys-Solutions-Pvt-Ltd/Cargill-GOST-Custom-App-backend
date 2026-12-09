import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type { UserProfileRow } from "./auth.types.js";

/**
 * Profile columns from the GOST user table. GOST keeps the role on the user row
 * ('sysadmin' | 'user') and has no role or department tables, so roleName repeats
 * the role code and the department fields are always null.
 */
const userProfileColumns = (gostSchema: string): string => `
    SELECT col_user_id::text AS "userId",
           col_user_name     AS "userName",
           col_role          AS "roleCode",
           col_role          AS "roleName",
           NULL::text        AS "departmentId",
           NULL::text        AS "departmentCode",
           NULL::text        AS "departmentName"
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
