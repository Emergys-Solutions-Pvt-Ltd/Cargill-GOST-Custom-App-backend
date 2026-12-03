import { Router } from "express";
import {
  getLsgDetail,
  getLsgFarmerBankAccounts,
  getLsgHistory,
  getLsgStockpilling,
} from "./lsg.controller.js";
import {
  getLsgDetailSchema,
  getLsgFarmerBankAccountsSchema,
  getLsgHistorySchema,
  getLsgStockpillingSchema,
} from "./lsg.schema.js";
import { validate } from "../../middlewares/validate.middleware.js";
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";
// import { authorize } from "../../middlewares/authorize.middleware.js";

const router: Router = Router();

// const ROLES = {
//   ADMIN: ["sysadmin"],
//   NON_ADMIN: ["user"],
// } as const;

/**
 * @swagger
 * /lsg/get-lsg-details:
 *   post:
 *     summary: Get LSG details for a ticket
 *     tags: [LSG]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ticketId]
 *             properties:
 *               ticketId:
 *                 type: string
 *                 description: Daily action ticket col_id/name, or an LSG col_id/name. LSGs are linked to a ticket via the ticket's farmer (LSG client).
 *                 example: "DEMOLSG00000000001"
 *     responses:
 *       200:
 *         description: LSG details returned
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
  "/get-lsg-details",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getLsgDetailSchema, "body"),
  getLsgDetail,
);

/**
 * @swagger
 * /lsg/get-lsg-history:
 *   post:
 *     summary: Get the change history of a selected LSG
 *     tags: [LSG]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [lsgId]
 *             properties:
 *               lsgId:
 *                 type: string
 *                 description: col_id of the LSG returned by get-lsg-details
 *                 example: "DEMOLSG00000000001"
 *     responses:
 *       200:
 *         description: LSG history returned (newest first)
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
  "/get-lsg-history",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getLsgHistorySchema, "body"),
  getLsgHistory,
);

/**
 * @swagger
 * /lsg/get-lsg-stockpilling:
 *   post:
 *     summary: Get paginated stockpilling details of a selected LSG
 *     tags: [LSG]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [lsgId]
 *             properties:
 *               lsgId:
 *                 type: string
 *                 description: col_id of the LSG returned by get-lsg-details
 *                 example: "DEMOLSG00000000001"
 *               page:
 *                 type: integer
 *                 minimum: 1
 *                 default: 1
 *               pageSize:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 100
 *                 default: 10
 *     responses:
 *       200:
 *         description: Stockpilling lines and pagination returned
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
  "/get-lsg-stockpilling",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getLsgStockpillingSchema, "body"),
  getLsgStockpilling,
);

/**
 * @swagger
 * /lsg/get-lsg-farmer-bank-accounts:
 *   post:
 *     summary: Get the bank account details of the farmer (client) of a selected LSG
 *     tags: [LSG]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [FarmerId]
 *             properties:
 *               FarmerId:
 *                 type: string
 *                 description: Farmer col_id (LSG client, col_bmcrf_cliente__c)
 *                 example: "DEMOFRM00000000001"
 *     responses:
 *       200:
 *         description: Farmer bank accounts of the LSG (bank account, quantity and payment detail per slot 1-15)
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
 *         description: LSG not found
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
  "/get-lsg-farmer-bank-accounts",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getLsgFarmerBankAccountsSchema, "body"),
  getLsgFarmerBankAccounts,
);

export default router;
