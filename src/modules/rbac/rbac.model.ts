import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import { withTransaction } from "../../utils/transaction.js";
import type {
  AddUserInput,
  AddUserResult,
  DeleteUsersInput,
  DeleteUsersResult,
  EditUserInput,
  EditUserResult,
  GetUsersBody,
  UserListItem,
  UserSortField,
} from "./rbac.types.js";

/** Name of the violated unique constraint for a pg unique_violation (23505), else undefined. */
const uniqueViolation = (err: unknown): string | undefined => {
  const e = err as { code?: string; constraint?: string };
  return e.code === "23505" ? e.constraint : undefined;
};

/** Unique indexes on <gost>.tbl_gost_app_user (data-team names — must match the DB). */
const GOST_EMAIL_UNIQUE = "gost_uq_app_user_email_ci";
const GOST_USER_NAME_UNIQUE = "gost_uq_app_user_user_name_ci";

/** Maps a unique violation on tbl_gost_app_user to its error code, or undefined for other errors. */
const duplicateError = (err: unknown): "EMAIL_EXISTS" | "USER_NAME_EXISTS" | undefined => {
  const constraint = uniqueViolation(err);
  if (constraint === GOST_EMAIL_UNIQUE) return "EMAIL_EXISTS";
  if (constraint === GOST_USER_NAME_UNIQUE) return "USER_NAME_EXISTS";
  return undefined;
};

/**
 * Inserts a user into <gost>.tbl_gost_app_user. col_user_guid and col_created_at come from
 * column defaults. Email and user name are unique case-insensitively (indexes above).
 */
export const addUserModel = async ({
  role,
  userName,
  email,
  phoneNo,
  createdBy,
}: AddUserInput): Promise<AddUserResult> => {
  const { gostSchema } = getConfig();

  try {
    const result = await getPool().query<{ userGuid: string }>(
      `INSERT INTO ${gostSchema}.tbl_gost_app_user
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
 * API sort field → SQL expression. Only these fixed strings are ever placed in ORDER BY,
 * so sortBy can never inject SQL. Text columns sort case-insensitively.
 */
const USER_SORT_SQL: Record<UserSortField, string> = {
  roleCode: "col_role",
  userName: "LOWER(col_user_name)",
  email: "LOWER(col_email)",
  phoneNo: "col_phone_no",
  createdAt: "col_created_at",
};

/**
 * Whole-word search on col_app_user_search_vector (GIN-indexed). plainto_tsquery ANDs the words
 * and ignores operators, so user input is safe. Punctuation is turned into spaces first — the same
 * way the vector splits emails — so "virat@gmail.com" searches the words virat, gmail, com.
 */
const WORD_MATCH = `col_app_user_search_vector @@
         plainto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g'))`;

/**
 * Phone search: a search made only of digits and phone punctuation (+ - ( ) . spaces) with at
 * least MIN_PHONE_DIGITS digits also matches any phone whose digits contain the searched digits,
 * ignoring "+", spaces and dashes on both sides. So "8986578909", "918986578909",
 * "+918986578909" and "+91 89865-78909" all find "+918986578909" — word search alone can't,
 * because the vector keeps "+918986578909" as one word.
 */
const PHONE_LIKE = /^[\d\s+\-().]+$/;
const MIN_PHONE_DIGITS = 4;
const PHONE_MATCH = `regexp_replace(COALESCE(col_phone_no, ''), '[^0-9]', '', 'g') LIKE '%' || $2 || '%'`;

/** WHERE clause + params for the users search. No letters/digits → no filter. */
const buildUserSearch = (
  search: string | null | undefined,
): { where: string; params: string[] } => {
  if (!search || !/[\p{L}\p{N}]/u.test(search)) return { where: "", params: [] };

  const digits = search.replace(/\D/g, "");
  if (PHONE_LIKE.test(search) && digits.length >= MIN_PHONE_DIGITS) {
    return { where: `WHERE (${WORD_MATCH} OR ${PHONE_MATCH})`, params: [search, digits] };
  }
  return { where: `WHERE ${WORD_MATCH}`, params: [search] };
};

/**
 * One page of users plus the total count, for the users table.
 * search: every word must exactly match a word of the user's name, email, phone or role
 * (case-insensitive); a phone-like search also matches part of a phone number (see PHONE_LIKE).
 * Text with no letters/digits means no filter. The count uses the same filter.
 * Empty values (e.g. no phone) always sort last. col_user_id breaks ties so pages are stable.
 */
export const getUsersModel = async ({
  search,
  page,
  pageSize,
  sortBy,
  sortOrder,
}: GetUsersBody): Promise<{ rows: UserListItem[]; totalItems: number }> => {
  const { gostSchema } = getConfig();
  const direction = sortOrder === "desc" ? "DESC" : "ASC";
  const offset = (page - 1) * pageSize;

  const { where, params: filterParams } = buildUserSearch(search);
  const limitParam = filterParams.length + 1;

  const [rowsResult, countResult] = await Promise.all([
    getPool().query<UserListItem>(
      `SELECT col_user_guid AS "userGuid",
              col_role      AS "roleCode",
              col_user_name AS "userName",
              col_email     AS "email",
              col_phone_no  AS "phoneNo"
       FROM   ${gostSchema}.tbl_gost_app_user
       ${where}
       ORDER  BY ${USER_SORT_SQL[sortBy]} ${direction} NULLS LAST, col_user_id ${direction}
       LIMIT  $${limitParam} OFFSET $${limitParam + 1}`,
      [...filterParams, pageSize, offset],
    ),
    getPool().query<{ total: string }>(
      `SELECT COUNT(*) AS total FROM ${gostSchema}.tbl_gost_app_user ${where}`,
      filterParams,
    ),
  ]);

  return { rows: rowsResult.rows, totalItems: Number(countResult.rows[0]!.total) };
};

/**
 * Updates role (optional), name, email and (optionally) phone of the user identified by col_user_guid.
 * role / phoneNo: undefined → unchanged; phoneNo null → cleared.
 * Returns USER_NOT_FOUND, CANNOT_EDIT_OWN_EMAIL when the caller (requestedBy) changes their own
 * email, LAST_SYSADMIN when the change would demote the only sysadmin, or
 * EMAIL_EXISTS / USER_NAME_EXISTS when the new value belongs to another user
 * (case-insensitive unique indexes). One transaction; sysadmin rows are locked first, so two
 * concurrent requests cannot each demote "the other" last sysadmin.
 */
export const editUserModel = async ({
  userGuid,
  role,
  userName,
  email,
  phoneNo,
  updatedBy,
  requestedBy,
}: EditUserInput): Promise<EditUserResult> => {
  const { gostSchema } = getConfig();
  const T = `${gostSchema}.tbl_gost_app_user`;

  try {
    return await withTransaction<EditUserResult>(async (client) => {
      // Lock every sysadmin row plus the target (lock order: by id, avoids deadlocks).
      const locked = await client.query<{ guid: string; email: string; role: string }>(
        `SELECT col_user_guid::text AS guid, col_email AS email, col_role AS role
         FROM   ${T}
         WHERE  col_role = 'sysadmin' OR col_user_guid = $1
         ORDER  BY col_user_id
         FOR UPDATE`,
        [userGuid],
      );
      const target = locked.rows.find((r) => r.guid === userGuid);
      if (!target) return { error: "USER_NOT_FOUND" };

      // The signed-in user may edit their own record, but not their own email (case-insensitive).
      const currentEmail = target.email.toLowerCase();
      const editingSelf = !!requestedBy && currentEmail === requestedBy.toLowerCase();
      if (editingSelf && email.toLowerCase() !== currentEmail) {
        return { error: "CANNOT_EDIT_OWN_EMAIL" };
      }

      const demotingSysadmin =
        target.role === "sysadmin" && role !== undefined && role !== "sysadmin";
      const sysadmins = locked.rows.filter((r) => r.role === "sysadmin").length;
      if (demotingSysadmin && sysadmins <= 1) return { error: "LAST_SYSADMIN" };

      const result = await client.query<{ userGuid: string }>(
        `UPDATE ${T}
         SET    col_role       = COALESCE($7, col_role),
                col_user_name  = $2,
                col_email      = $3,
                col_phone_no   = CASE WHEN $4::boolean THEN $5 ELSE col_phone_no END,
                col_updated_by = $6,
                col_updated_at = CURRENT_TIMESTAMP
         WHERE  col_user_guid  = $1
         RETURNING col_user_guid AS "userGuid"`,
        [
          userGuid,
          userName,
          email,
          phoneNo !== undefined,
          phoneNo || null,
          updatedBy,
          role ?? null,
        ],
      );
      return result.rows[0] ?? { error: "USER_NOT_FOUND" };
    });
  } catch (err) {
    const error = duplicateError(err);
    if (error) return { error };
    throw err;
  }
};

/**
 * Hard-deletes users by col_user_guid, in one transaction.
 * - GUIDs that do not exist are skipped and reported; USERS_NOT_FOUND only if none exist.
 * - CANNOT_DELETE_SELF if the caller's own account is in the list.
 * - LAST_SYSADMIN if the delete would leave no sysadmin.
 * Any rejection deletes nothing. Sysadmin rows are locked first, so two concurrent requests
 * cannot each remove "the other" last sysadmin.
 */
export const deleteUsersModel = async ({
  userGuids,
  requestedBy,
}: DeleteUsersInput): Promise<DeleteUsersResult> => {
  const { gostSchema } = getConfig();
  const T = `${gostSchema}.tbl_gost_app_user`;

  return withTransaction<DeleteUsersResult>(async (client) => {
    // Lock every sysadmin row plus the targeted rows (lock order: by id, avoids deadlocks).
    const locked = await client.query<{ guid: string; email: string; role: string }>(
      `SELECT col_user_guid::text AS guid, col_email AS email, col_role AS role
       FROM   ${T}
       WHERE  col_role = 'sysadmin' OR col_user_guid = ANY($1::uuid[])
       ORDER  BY col_user_id
       FOR UPDATE`,
      [userGuids],
    );

    const wanted = new Set(userGuids);
    const targets = locked.rows.filter((r) => wanted.has(r.guid));
    if (targets.length === 0) return { error: "USERS_NOT_FOUND" };

    if (requestedBy && targets.some((r) => r.email.toLowerCase() === requestedBy.toLowerCase())) {
      return { error: "CANNOT_DELETE_SELF" };
    }

    const sysadmins = locked.rows.filter((r) => r.role === "sysadmin").length;
    const deletingSysadmins = targets.filter((r) => r.role === "sysadmin").length;
    if (deletingSysadmins > 0 && sysadmins - deletingSysadmins < 1) {
      return { error: "LAST_SYSADMIN" };
    }

    const deleted = await client.query<{ guid: string }>(
      `DELETE FROM ${T} WHERE col_user_guid = ANY($1::uuid[]) RETURNING col_user_guid::text AS guid`,
      [targets.map((r) => r.guid)],
    );
    const deletedUserGuids = deleted.rows.map((r) => r.guid);
    const deletedSet = new Set(deletedUserGuids);

    return {
      deletedCount: deletedUserGuids.length,
      deletedUserGuids,
      notFoundUserGuids: userGuids.filter((g) => !deletedSet.has(g)),
    };
  });
};
