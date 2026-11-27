import Joi from "joi";
import type { AddUserBody, DepartmentFilterBody, EditUserBody } from "./rbac.types.js";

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

export const getUsersSchema = Joi.object<DepartmentFilterBody>({
  departmentId: positiveInt().optional(),
});

/**
 * Matches the "Edit User" form: User Name*, Email*, Mobile Number. Role is NOT editable —
 * a roleCode in the body is stripped (stripUnknown) and never reaches the update.
 */
export const editUserSchema = Joi.object<EditUserBody>({
  userGuid: Joi.string().trim().guid().required(),
  userName: Joi.string().trim().max(100).required(),
  email: Joi.string().trim().lowercase().email().max(320).required(),
  // Optional: omit to keep the current number; "" or null clears it.
  phoneNo: phoneNo().allow("", null).optional(),
});
