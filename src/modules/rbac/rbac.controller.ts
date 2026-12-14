import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import type { MessageConfig } from "../../types/common.js";
import { isErrorResult } from "../../types/common.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  addUserService,
  deleteUsersService,
  editUserService,
  getUsersService,
} from "./rbac.service.js";
import type {
  AddUserBody,
  AddUserError,
  DeleteUsersBody,
  DeleteUsersError,
  EditUserBody,
  EditUserError,
  GetUsersBody,
} from "./rbac.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

// ─── Error code → response message maps (exhaustive by type) ───────────────────

const ADD_USER_ERRORS: Record<AddUserError, MessageConfig> = {
  EMAIL_EXISTS: MESSAGES.userAlreadyExists,
  USER_NAME_EXISTS: MESSAGES.userNameAlreadyExists,
};

const EDIT_USER_ERRORS: Record<EditUserError, MessageConfig> = {
  USER_NOT_FOUND: MESSAGES.userNotFound,
  EMAIL_EXISTS: MESSAGES.userAlreadyExists,
  USER_NAME_EXISTS: MESSAGES.userNameAlreadyExists,
  LAST_SYSADMIN: MESSAGES.lastSysadminRoleChange,
  CANNOT_EDIT_OWN_EMAIL: MESSAGES.cannotEditOwnEmail,
};

const DELETE_USERS_ERRORS: Record<DeleteUsersError, MessageConfig> = {
  USERS_NOT_FOUND: MESSAGES.usersNotFound,
  CANNOT_DELETE_SELF: MESSAGES.cannotDeleteSelf,
  LAST_SYSADMIN: MESSAGES.lastSysadmin,
};

// ─── Handlers ──────────────────────────────────────────────────────────────────

/**
 * POST /rbac/add-user
 * Body: { roleCode: "sysadmin" | "user", userName, email, phoneNo } — all required.
 * Returns: { userGuid }
 */
export const addUser = handler<AddUserBody>(async (req, res) => {
  const { roleCode, userName, email, phoneNo } = req.body;

  // Set by authenticateJwt from the token's email claim.
  const createdBy = req.user?.email || "test@gmail.com";

  const result = await addUserService({ role: roleCode, userName, email, phoneNo, createdBy });

  if (isErrorResult<AddUserError>(result)) return res.sendResponse(ADD_USER_ERRORS[result.error]);

  return res.sendResponse(MESSAGES.userAdded, { userGuid: result.userGuid });
});

/**
 * POST /rbac/get-users
 * Body: { search?, page?, pageSize?, sortBy?, sortOrder? } — defaults filled by getUsersSchema.
 * Returns: { users: [{ userGuid, roleCode, userName, email, phoneNo }], pagination }
 */
export const getUsers = handler<GetUsersBody>(async (req, res) => {
  const { search, page, pageSize, sortBy, sortOrder } = req.body;

  const result = await getUsersService({ search, page, pageSize, sortBy, sortOrder });
  return res.sendResponse(MESSAGES.usersFetched, result);
});

/**
 * POST /rbac/edit-user
 * Body: { userGuid, roleCode?, userName, email, phoneNo? } — omit roleCode to keep the role.
 * Returns: { userGuid }
 */
export const editUser = handler<EditUserBody>(async (req, res) => {
  const { userGuid, roleCode, userName, email, phoneNo } = req.body;

  // Audit email of the caller, set by authenticateJwt from the token's email claim.
  // TODO: remove the fallback when authenticateJwt is re-enabled on this route (same as add-user).
  const updatedBy = req.user?.email || "test@gmail.com";
  if (!updatedBy) return res.sendResponse(MESSAGES.unauthorized);

  const result = await editUserService({
    userGuid,
    role: roleCode,
    userName,
    email,
    phoneNo,
    updatedBy,
    // Token email only (not the test fallback); undefined while auth is disabled → check skipped.
    requestedBy: req.user?.email,
  });

  if (isErrorResult<EditUserError>(result)) return res.sendResponse(EDIT_USER_ERRORS[result.error]);

  return res.sendResponse(MESSAGES.userUpdated, { userGuid: result.userGuid });
});

/**
 * POST /rbac/delete-users — hard delete.
 * Body: { userGuids: string[] } (1–100)
 * Returns: { deletedCount, deletedUserGuids, notFoundUserGuids }
 */
export const deleteUsers = handler<DeleteUsersBody>(async (req, res) => {
  const { userGuids } = req.body;

  // Caller's email from the token; undefined while auth is disabled (self-delete check skipped).
  const requestedBy = req.user?.email;

  const result = await deleteUsersService({ userGuids, requestedBy });

  if (isErrorResult<DeleteUsersError>(result)) {
    return res.sendResponse(DELETE_USERS_ERRORS[result.error]);
  }

  return res.sendResponse(MESSAGES.usersDeleted, result);
});
