import type { ErrorResult, Id } from "../../types/common.js";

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

export interface DepartmentFilterBody {
  departmentId?: number;
}

/** "Edit User" form. Role is not editable. Joi lowercases email. */
export interface EditUserBody {
  userGuid: string;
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

export interface DepartmentFilterInput {
  departmentId?: Id | undefined;
}

export interface EditUserInput {
  userGuid: string;
  userName: string;
  email: string;
  /** undefined → keep current; null → clear. */
  phoneNo?: string | null | undefined;
  /** Email of the signed-in user (req.user.email). */
  updatedBy: string;
}

export interface UserOverviewRow {
  userId: string;
  userName: string;
  email: string;
  phoneNo: string | null;
  workLocation: string | null;
  roleCode: string;
  roleName: string;
  departmentId: string | null;
  departmentName: string | null;
  isActive: boolean;
  lastLogin: Date | null;
  groupsAssigned: string | number;
  queuesAssigned: string | number;
  totalCount: string;
}

export type AddUserError = "EMAIL_EXISTS" | "USER_NAME_EXISTS";
export type AddUserResult = { userGuid: string } | ErrorResult<AddUserError>;

export type EditUserError = "USER_NOT_FOUND" | "EMAIL_EXISTS" | "USER_NAME_EXISTS";
export type EditUserResult = { userGuid: string } | ErrorResult<EditUserError>;

export interface UserOverview {
  userId: string;
  userName: string;
  email: string;
  phoneNo: string | null;
  workLocation: string | null;
  roleCode: string;
  roleName: string;
  departmentId: string | null;
  departmentName: string | null;
  groupsAssigned: number;
  queuesAssigned: number;
  isActive: boolean;
  lastLogin: Date | null;
}
