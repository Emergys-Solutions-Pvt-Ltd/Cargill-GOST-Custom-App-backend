import Joi from "joi";
import { USER_SORT_FIELDS } from "./rbac.types.js";
import type { AddUserBody, DeleteUsersBody, EditUserBody, GetUsersBody } from "./rbac.types.js";

const positiveInt = () => Joi.number().integer().positive();

/**
 * Mobile number: spaces are removed first ("+91 7876564534" → "+917876564534"), then it must be
 * digits with an optional leading "+", 7–15 digits (E.164 length). Stored without spaces.
 */
const phoneNo = () =>
  Joi.string()
    .replace(/\s+/g, "")
    .pattern(/^\+?[0-9]{7,15}$/)
    .messages({
      "string.pattern.base": "Mobile number must be 7–15 digits, optionally starting with +",
    });

/** Matches the "Add New User" form: User Role, User Name*, Email*, Mobile Number*. */
export const addUserSchema = Joi.object<AddUserBody>({
  // Required; only "sysadmin" or "user" (case-insensitive, stored lowercase).
  roleCode: Joi.string().trim().lowercase().valid("sysadmin", "user").required(),
  userName: Joi.string().trim().max(100).required(),
  email: Joi.string().trim().lowercase().email().max(320).required(),
  phoneNo: phoneNo().required(),
});

/**
 * Users table. All fields optional:
 * - search    search-box text, max 100 chars; "" / null / whitespace → no filter
 * - page     ≥ 1, default 1 (a page past the end returns an empty list)
 * - pageSize  1–100, default 8
 * - sortBy    roleCode | userName | email | phoneNo | createdAt, default createdAt
 * - sortOrder asc | desc (case-insensitive); default desc for createdAt (newest first), else asc
 */
export const getUsersSchema = Joi.object<GetUsersBody>({
  search: Joi.string().trim().max(100).allow("", null).optional(),
  page: positiveInt().default(1),
  pageSize: positiveInt().max(100).default(8),
  sortBy: Joi.string()
    .valid(...USER_SORT_FIELDS)
    .default("createdAt"),
  sortOrder: Joi.string()
    .trim()
    .lowercase()
    .valid("asc", "desc")
    .when("sortBy", {
      is: "createdAt",
      then: Joi.any().default("desc"),
      otherwise: Joi.any().default("asc"),
    }),
});

/**
 * Matches the "Edit User" form: User Role, User Name*, Email*, Mobile Number.
 * roleCode: "sysadmin" or "user" (case-insensitive, stored lowercase); omit to keep the current role.
 */
export const editUserSchema = Joi.object<EditUserBody>({
  // Standard GUID only (hyphens, no braces); lowercased because Postgres returns it lowercase.
  userGuid: Joi.string().trim().lowercase().guid({ separator: "-", wrapper: false }).required(),
  roleCode: Joi.string().trim().lowercase().valid("sysadmin", "user").optional(),
  userName: Joi.string().trim().max(100).required(),
  email: Joi.string().trim().lowercase().email().max(320).required(),
  // Optional: omit to keep the current number; "" or null clears it.
  phoneNo: phoneNo().allow("", null).optional(),
});

/**
 * Delete users: 1–100 GUIDs from the table's checkboxes (or one from a row's action menu).
 * GUIDs are lowercased so the same user in different case counts as a duplicate.
 */
export const deleteUsersSchema = Joi.object<DeleteUsersBody>({
  userGuids: Joi.array()
    .items(Joi.string().trim().lowercase().guid({ separator: "-", wrapper: false }))
    .min(1)
    .max(100)
    .unique()
    .required()
    .messages({
      "array.min": "Select at least one user to delete",
      "array.unique": "userGuids contains the same user more than once",
    }),
});
