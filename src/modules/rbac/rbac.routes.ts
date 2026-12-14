import { Router } from "express";
import { addUser, getUsers, editUser, deleteUsers } from "./rbac.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  addUserSchema,
  getUsersSchema,
  editUserSchema,
  deleteUsersSchema,
} from "./rbac.validation.js";
// TODO: auth is disabled on every RBAC route for local testing. Restore these together with the
// commented-out authenticateJwt / authorize lines below (authorize must first read tbl_app_user).
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";
// import { authorize } from "../../middlewares/authorize.middleware.js";
// const ROLES = {
//   ADMIN: ["sysadmin"],
//   NON_ADMIN: ["user"],
// } as const;
const router: Router = Router();

/**
 * @swagger
 * /rbac/add-user:
 *   post:
 *     summary: Add a new user
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [roleCode, userName, email, phoneNo]
 *             properties:
 *               roleCode:
 *                 type: string
 *                 enum: [sysadmin, user]
 *                 description: Case-insensitive; stored lowercase. Any other value is rejected.
 *                 example: "user"
 *               userName:
 *                 type: string
 *                 example: "John Doe"
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "john.doe@example.com"
 *               phoneNo:
 *                 type: string
 *                 description: Spaces are removed, then 7–15 digits with optional leading +.
 *                 example: "+91 7876564534"
 *     responses:
 *       200:
 *         description: User created — returns { userGuid }
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       409:
 *         description: A user with this email or this user name already exists
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/add-user",
  // authenticateJwt,
  // authorize(...ROLES.ADMIN),
  validate(addUserSchema),
  addUser,
);

/**
 * @swagger
 * /rbac/get-users:
 *   post:
 *     summary: Users table — searchable, paginated and sortable
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               search:
 *                 type: string
 *                 maxLength: 100
 *                 nullable: true
 *                 description: >-
 *                   Search box, whole words only. Each word must match a word in the user's name,
 *                   email, phone or role (case-insensitive), e.g. "sanket", "gmail", "9876543210".
 *                   A search of only digits and phone punctuation (+ - ( ) . spaces) with 4+ digits
 *                   also matches part of a phone number, ignoring "+", spaces and dashes —
 *                   "8986578909", "+91 89865-78909" and "65789" all find "+918986578909".
 *                   Empty or null → no filter.
 *                   pagination.totalItems counts only the matching users.
 *               page:
 *                 type: integer
 *                 minimum: 1
 *                 default: 1
 *               pageSize:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 100
 *                 default: 8
 *               sortBy:
 *                 type: string
 *                 enum: [roleCode, userName, email, phoneNo, createdAt]
 *                 default: createdAt
 *               sortOrder:
 *                 type: string
 *                 enum: [asc, desc]
 *                 description: Default desc when sorting by createdAt (newest first), otherwise asc.
 *           example:
 *             search: "virat"
 *             page: 1
 *             pageSize: 8
 *             sortBy: userName
 *             sortOrder: asc
 *     responses:
 *       200:
 *         description: >-
 *           { users: [{ userGuid, roleCode, userName, email, phoneNo }],
 *             pagination: { page, pageSize, totalItems, totalPages } }
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/get-users",
  // authenticateJwt,
  // authorize(...ROLES.ADMIN),
  validate(getUsersSchema),
  getUsers,
);

/**
 * @swagger
 * /rbac/edit-user:
 *   post:
 *     summary: Edit a user (role, name, email, mobile number)
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userGuid, userName, email]
 *             properties:
 *               userGuid:
 *                 type: string
 *                 format: uuid
 *                 example: "38cdcaca-31a3-4fce-82d6-3c6e2db4671e"
 *               roleCode:
 *                 type: string
 *                 enum: [sysadmin, user]
 *                 description: Case-insensitive. Omit to keep the current role.
 *                 example: "user"
 *               userName:
 *                 type: string
 *                 example: "Guido Paladino"
 *               email:
 *                 type: string
 *                 format: email
 *                 description: >-
 *                   When editing your own account, send your current email unchanged
 *                   (case is ignored); a different value returns 403.
 *                 example: "john.smith@cargill.com"
 *               phoneNo:
 *                 type: string
 *                 nullable: true
 *                 description: >-
 *                   Spaces are removed, then 7–15 digits with optional leading +.
 *                   Omit to keep the current number; "" or null clears it.
 *                 example: "+91 7876564534"
 *     responses:
 *       200:
 *         description: User updated — returns { userGuid }
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: >-
 *           The caller is editing their own account and sent a different email (you cannot
 *           change your own email; name, mobile and role can still be edited). Nothing was saved.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: No user with this userGuid
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       409:
 *         description: >-
 *           Email or user name already used by another user, or the change would demote the
 *           only sysadmin (at least one sysadmin must remain)
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/edit-user",
  // authenticateJwt,
  // authorize(...ROLES.ADMIN),
  validate(editUserSchema),
  editUser,
);

/**
 * @swagger
 * /rbac/delete-users:
 *   post:
 *     summary: Hard-delete one or more users (table checkboxes or a row's action menu)
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userGuids]
 *             properties:
 *               userGuids:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 100
 *                 uniqueItems: true
 *                 items:
 *                   type: string
 *                   format: uuid
 *                 example: ["38cdcaca-31a3-4fce-82d6-3c6e2db4671e"]
 *     responses:
 *       200:
 *         description: >-
 *           Deleted. Returns { deletedCount, deletedUserGuids, notFoundUserGuids } — GUIDs that
 *           no longer exist are skipped and listed in notFoundUserGuids.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       403:
 *         description: The list contains the caller's own account. Nothing was deleted.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: None of the GUIDs exist.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       409:
 *         description: The delete would leave no sysadmin. Nothing was deleted.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/delete-users",
  // authenticateJwt,
  // authorize(...ROLES.ADMIN),
  validate(deleteUsersSchema),
  deleteUsers,
);

export default router;
