import type { ErrorResult } from "../../types/common.js";

// ─── Request bodies (shapes guaranteed by rbac.validation.ts) ──────────────────

/** Values allowed in rbac.app_user.role (enforced by the chk_app_user_role DB constraint). */
export type AppUserRole = "sysadmin" | "user";

/** "Add New User" form — all fields required. Joi lowercases roleCode and email. */
export interface AddUserBody {
  roleCode: AppUserRole;
  userName: string;
  email: string;
  phoneNo: string;
}

/** Columns the users table can be sorted by (API names, mapped to DB columns in the model). */
export const USER_SORT_FIELDS = ["roleCode", "userName", "email", "phoneNo", "createdAt"] as const;
export type UserSortField = (typeof USER_SORT_FIELDS)[number];
export type SortOrder = "asc" | "desc";

/** Users table: search + pagination + sorting. Joi fills the defaults. */
export interface GetUsersBody {
  /**
   * Search box text; whole words matched against name, email, phone and role. A phone-like search
   * (digits, + - ( ) . spaces; 4+ digits) also matches part of a phone number. Empty → no filter.
   */
  search?: string | null | undefined;
  page: number;
  pageSize: number;
  sortBy: UserSortField;
  sortOrder: SortOrder;
}

/** "Edit User" form. Joi lowercases roleCode and email. */
export interface EditUserBody {
  userGuid: string;
  /** undefined → keep the current role. */
  roleCode?: AppUserRole;
  userName: string;
  email: string;
  /** undefined → keep current; "" or null → clear. */
  phoneNo?: string | null;
}

export interface AddUserInput {
  role: AppUserRole;
  userName: string;
  email: string;
  phoneNo: string;
  /** Email of the signed-in user (req.user.email). */
  createdBy: string;
}

export interface EditUserInput {
  userGuid: string;
  /** undefined → keep the current role. */
  role?: AppUserRole | undefined;
  userName: string;
  email: string;
  /** undefined → keep current; null → clear. */
  phoneNo?: string | null | undefined;
  /** Email of the signed-in user (req.user.email). */
  updatedBy: string;
  /**
   * Caller's email from the token (no fallback); used to block changing your own email.
   * undefined while auth is disabled → check skipped.
   */
  requestedBy?: string | undefined;
}

/** One row of the users table. */
export interface UserListItem {
  userGuid: string;
  roleCode: AppUserRole;
  userName: string | null;
  email: string;
  phoneNo: string | null;
}

export interface Pagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface GetUsersResult {
  users: UserListItem[];
  pagination: Pagination;
}

export type AddUserError = "EMAIL_EXISTS" | "USER_NAME_EXISTS";
export type AddUserResult = { userGuid: string } | ErrorResult<AddUserError>;

/** Delete (checkbox selection or a single row's action menu). */
export interface DeleteUsersBody {
  userGuids: string[];
}

export interface DeleteUsersInput {
  userGuids: string[];
  /** Caller's email (req.user.email); used to block deleting your own account. */
  requestedBy?: string | undefined;
}

export type DeleteUsersError = "USERS_NOT_FOUND" | "CANNOT_DELETE_SELF" | "LAST_SYSADMIN";
export type DeleteUsersResult =
  | { deletedCount: number; deletedUserGuids: string[]; notFoundUserGuids: string[] }
  | ErrorResult<DeleteUsersError>;

export type EditUserError =
  | "USER_NOT_FOUND"
  | "EMAIL_EXISTS"
  | "USER_NAME_EXISTS"
  | "LAST_SYSADMIN"
  | "CANNOT_EDIT_OWN_EMAIL";
export type EditUserResult = { userGuid: string } | ErrorResult<EditUserError>;
