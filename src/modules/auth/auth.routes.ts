import { Router } from "express";
import { logout, updateLanguage, verifyUserAccess } from "./auth.controller.js";
import { updateLanguageSchema } from "./auth.validation.js";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";

const router: Router = Router();

/**
 * POST /api/auth/verify-access
 * Protected. No body needed — email read from JWT.
 * Frontend calls this once after SSO login to load user context.
 *
 * @swagger
 * /auth/verify-access:
 *   post:
 *     summary: Verify SSO token and load user context
 *     description: >-
 *       Returns the profile of the user in the token: { userId, userName, roleCode, roleName,
 *       language }. language is the saved EN/ES choice ("en" | "es"), so the UI can open in it.
 *       Also stamps the last login.
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User context loaded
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
 *         description: The email in the token is not a registered user
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/verify-access", authenticateJwt, verifyUserAccess);

/**
 * POST /api/auth/update-language
 * Protected. Body: { language: "en" | "es" } — saved for the user in the JWT.
 *
 * @swagger
 * /auth/update-language:
 *   post:
 *     summary: Save the logged-in user's UI language
 *     description: >-
 *       Saves the language chosen in the EN/ES toggle for the user in the token, so the UI
 *       opens in it next time. Users can only change their own language. Returns { language }.
 *       The saved value is read back from verify-access ("language" in the profile).
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [language]
 *             properties:
 *               language:
 *                 type: string
 *                 enum: [en, es]
 *                 description: Case-insensitive; saved lowercase.
 *                 example: es
 *     responses:
 *       200:
 *         description: '{ language: "en" | "es" }'
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Missing or invalid token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       403:
 *         description: The email in the token is not a registered user
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: language is missing or is not en or es
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/update-language", authenticateJwt, validate(updateLanguageSchema), updateLanguage);

/**
 * POST /api/auth/logout
 * Protected. No body — the token in the Authorization header is the one logged out.
 *
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Log out — invalidate the current access token
 *     description: >-
 *       Stores the SHA-256 hash of the bearer token (never the token itself) in
 *       tbl_gost_revoked_token until the token's exp. Every later request with that token gets
 *       401, even though Azure AD still considers it valid. Only this token is invalidated; the
 *       user's other sessions keep working. Call it before signing out of Microsoft (MSAL) in the
 *       frontend. Calling it again with the same token returns 401.
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Logged out; the token no longer works on this API
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Missing, invalid, expired or already logged-out token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/logout", authenticateJwt, logout);

export default router;
