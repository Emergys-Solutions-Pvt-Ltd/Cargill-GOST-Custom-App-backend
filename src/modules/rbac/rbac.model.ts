import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  AddUserInput,
  AddUserResult,
  DepartmentFilterInput,
  EditUserInput,
  EditUserResult,
  UserOverviewRow,
} from "./rbac.types.js";

/** Name of the violated unique constraint for a pg unique_violation (23505), else undefined. */
const uniqueViolation = (err: unknown): string | undefined => {
  const e = err as { code?: string; constraint?: string };
  return e.code === "23505" ? e.constraint : undefined;
};

/** Unique indexes on <gold>.tbl_app_user (data-team names — must match the DB). */
const GOLD_EMAIL_UNIQUE = "gold_uq_app_user_email_ci";
const GOLD_USER_NAME_UNIQUE = "gold_uq_app_user_user_name_ci";

/** Maps a unique violation on tbl_app_user to its error code, or undefined for other errors. */
const duplicateError = (err: unknown): "EMAIL_EXISTS" | "USER_NAME_EXISTS" | undefined => {
  const constraint = uniqueViolation(err);
  if (constraint === GOLD_EMAIL_UNIQUE) return "EMAIL_EXISTS";
  if (constraint === GOLD_USER_NAME_UNIQUE) return "USER_NAME_EXISTS";
  return undefined;
};

/**
 * Inserts a user into <gold>.tbl_app_user. col_user_guid and col_created_at come from
 * column defaults. Email and user name are unique case-insensitively (indexes above).
 */
export const addUserModel = async ({
  role,
  userName,
  email,
  phoneNo,
  createdBy,
}: AddUserInput): Promise<AddUserResult> => {
  const { rbacSchema } = getConfig();

  try {
    const result = await getPool().query<{ userGuid: string }>(
      `INSERT INTO ${rbacSchema}.tbl_app_user
         (col_user_name, col_email, col_phone_no, col_role, col_created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING col_user_guid AS "userGuid"`,
      [userName, email, phoneNo, role, createdBy],
    );
    return result.rows[0]!;
  } catch (err) {
    const error = duplicateError(err);
    if (error) return { error };
    throw err;
  }
};

/**
 * Fetches users for the overview table.
 *
 * groupsAssigned:
 *   USER → count of groups directly assigned to this user
 *
 * queuesAssigned:
 *   USER → count of queues directly assigned in user_queue
 */
export const getUsersOverviewModel = async ({
  departmentId,
}: DepartmentFilterInput): Promise<UserOverviewRow[]> => {
  const { rbacSchema } = getConfig();

  const query = `
    WITH base AS (
      SELECT
        COALESCE(u.user_guid::text, u.user_id::text) AS "userId",
        u.user_name          AS "userName",
        u.email,
        u.phone_no           AS "phoneNo",
        u.work_location      AS "workLocation",
        r.role_code          AS "roleCode",
        r.role_name          AS "roleName",
        COALESCE(d.department_guid::text, d.department_id::text) AS "departmentId",
        d.department_name    AS "departmentName",
        u.is_active          AS "isActive",
        u.last_login_at      AS "lastLogin",

        -- groupsAssigned:
        --   USER     → direct groups on this user
        --   SysAdmin → 0
        CASE
          WHEN r.role_code = 'USER' THEN (
            SELECT COUNT(DISTINCT ug.group_id)
            FROM ${rbacSchema}.user_group ug
            WHERE ug.user_id = u.user_id
          )
          ELSE 0
        END AS "groupsAssigned",

        -- queuesAssigned:
        --   USER     → queues directly assigned in user_queue
        --   SysAdmin → 0
        CASE
          WHEN r.role_code = 'USER' THEN (
            SELECT COUNT(DISTINCT qu.queue_id)
            FROM ${rbacSchema}.user_queue qu
            WHERE qu.user_id = u.user_id
          )
          ELSE 0
        END AS "queuesAssigned"

      FROM ${rbacSchema}.app_user u

      JOIN ${rbacSchema}.role r
        ON r.role_id = u.role_id

      LEFT JOIN ${rbacSchema}.department d
        ON d.department_id = u.department_id

      ${departmentId ? `WHERE (d.department_guid::text = $1 OR d.department_id::text = $1)` : ""}
    )

    SELECT
      b.*,

      -- Total records before pagination
      COUNT(*) OVER() AS "totalCount"

    FROM base b

    ORDER BY
      b."departmentName",
      b."roleCode",
      b."userName"
  `;

  const params: string[] = departmentId ? [String(departmentId)] : [];

  const result = await getPool().query<UserOverviewRow>(query, params);
  return result.rows;
};

/**
 * Updates name, email and (optionally) phone of the user identified by col_user_guid.
 * Role is never updated. phoneNo: undefined → unchanged, null → cleared.
 * Returns USER_NOT_FOUND, or EMAIL_EXISTS / USER_NAME_EXISTS when the new value belongs to
 * another user (case-insensitive unique indexes).
 */
export const editUserModel = async ({
  userGuid,
  userName,
  email,
  phoneNo,
  updatedBy,
}: EditUserInput): Promise<EditUserResult> => {
  const { rbacSchema } = getConfig();

  try {
    const result = await getPool().query<{ userGuid: string }>(
      `UPDATE ${rbacSchema}.tbl_app_user
       SET    col_user_name  = $2,
              col_email      = $3,
              col_phone_no   = CASE WHEN $4::boolean THEN $5 ELSE col_phone_no END,
              col_updated_by = $6,
              col_updated_at = CURRENT_TIMESTAMP
       WHERE  col_user_guid  = $1
       RETURNING col_user_guid AS "userGuid"`,
      [userGuid, userName, email, phoneNo !== undefined, phoneNo || null, updatedBy],
    );
    return result.rows[0] ?? { error: "USER_NOT_FOUND" };
  } catch (err) {
    const error = duplicateError(err);
    if (error) return { error };
    throw err;
  }
};
