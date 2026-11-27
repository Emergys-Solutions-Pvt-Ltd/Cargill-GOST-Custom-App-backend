import { Router } from "express";
import { addUser, getUsers, editUser } from "./rbac.controller.js";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { addUserSchema, getUsersSchema, editUserSchema } from "./rbac.validation.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
const router: Router = Router();

const ROLES = {
  ADMIN: ["sysadmin"],
  NON_ADMIN: ["user"],
} as const;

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
 *     summary: Get all users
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
 *               departmentId:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Users returned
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
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(getUsersSchema),
  getUsers,
);

/**
 * @swagger
 * /rbac/edit-user:
 *   post:
 *     summary: Edit a user (name, email, mobile number — role is not editable)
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
 *               userName:
 *                 type: string
 *                 example: "Guido Paladino"
 *               email:
 *                 type: string
 *                 format: email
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
 *       404:
 *         description: No user with this userGuid
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       409:
 *         description: Email or user name already used by another user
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

export default router;
