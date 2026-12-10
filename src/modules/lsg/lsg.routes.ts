import { Router } from "express";
import {
  getLsgDetail,
  getLsgFarmerBankAccounts,
  getLsgFilterOptions,
  getLsgHistory,
  getLsgList,
  getLsgStockpilling,
} from "./lsg.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getLsgDetailSchema,
  getLsgFarmerBankAccountsSchema,
  getLsgHistorySchema,
  getLsgStockpillingSchema,
} from "./lsg.schema.js";
import { getLsgFilterOptionsSchema, getLsgListSchema } from "./lsg.validation.js";
// TODO: auth is disabled for local testing (same as RBAC). Restore with the lines below.
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";

const router: Router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     LsgFilters:
 *       type: object
 *       properties:
 *         team:
 *           type: array
 *           description: Assigned Team (col_ownerid), any of.
 *           items: { type: string }
 *         status:
 *           type: array
 *           description: Status (col_bmcrf_estado__c), any of.
 *           items: { type: string }
 *           example: ["Pendiente"]
 *         client:
 *           type: array
 *           description: Customer (col_bmcrf_farmer_name__c), any of.
 *           items: { type: string }
 *         createdDateFrom:
 *           type: string
 *           format: date
 *           description: Date of Creation (col_bmcrf_createddate_clone__c) from, inclusive.
 *           example: "2026-10-01"
 *         createdDateTo:
 *           type: string
 *           format: date
 *           description: Date of Creation to, inclusive.
 *           example: "2026-11-30"
 *         globalSearch:
 *           type: string
 *           description: >-
 *             Whole-word search over every landing-table column (case-insensitive, any order).
 *             Each word must equal a word of some column: "LSG-000001", "000001", "esperanza",
 *             "2026-10-03" and "2026" match; part of a word ("esper", "0000") does not.
 *             Text with no letters or digits means no filter.
 *           example: "esperanza pendiente"
 */

/**
 * @swagger
 * /lsg/get-data:
 *   post:
 *     summary: LSG — landing table (paginated, filtered, sorted)
 *     description: >-
 *       tbl_gost_stl_lsg rows (deleted rows excluded). Default sort: createdDate desc.
 *       Filters combine with AND; values within one multi-select combine with OR.
 *     tags: [LSG]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/LsgFilters'
 *               - type: object
 *                 properties:
 *                   page: { type: integer, minimum: 1, default: 1 }
 *                   pageSize: { type: integer, minimum: 1, maximum: 100, default: 10 }
 *                   sort:
 *                     type: array
 *                     maxItems: 5
 *                     items:
 *                       type: object
 *                       required: [col, dir]
 *                       properties:
 *                         col:
 *                           type: string
 *                           enum: [ticketNumber, customer, team, assignedUser, status, createdDate]
 *                         dir: { type: string, enum: [asc, desc] }
 *     responses:
 *       200:
 *         description: >-
 *           { tickets: [{ id, ticketNumber, customer, team, assignedUser, status,
 *             createdDate (YYYY-MM-DD) }],
 *             pagination: { total, page, pageSize, totalPages, hasNextPage, hasPrevPage } }
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/get-data",
  // authenticateJwt,
  validate(getLsgListSchema),
  getLsgList,
);

/**
 * @swagger
 * /lsg/get-filter-options:
 *   post:
 *     summary: LSG — filter panel dropdown options
 *     description: >-
 *       Distinct Assigned Team, Status and Customer values. Each list is narrowed by the other
 *       active filters and the search box, but not by its own selection (so more values can be added).
 *     tags: [LSG]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/LsgFilters'
 *     responses:
 *       200:
 *         description: "{ team: [...], status: [...], client: [...] }"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/get-filter-options",
  // authenticateJwt,
  validate(getLsgFilterOptionsSchema),
  getLsgFilterOptions,
);

// ─── Details, history, stockpilling, farmer bank accounts ───

// import { authenticateJwt } from "../../middlewares/auth.middleware.js";
// import { authorize } from "../../middlewares/authorize.middleware.js";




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
 *             required: [ticketId]
 *             properties:
 *               ticketId:
 *                 type: string
 *                 description: LSG col_id (the lsgId returned by get-lsg-details)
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
 *             required: [ticketId]
 *             properties:
 *               ticketId:
 *                 type: string
 *                 description: LSG col_id (the lsgId returned by get-lsg-details)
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
