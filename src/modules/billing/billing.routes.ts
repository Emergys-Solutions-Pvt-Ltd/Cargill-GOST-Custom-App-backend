import { Router } from "express";
import {
  getBillingFilterOptions,
  getBillingHistory,
  getBillingList,
  getTicketBillingDetails,
} from "./billing.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { getBillingFilterOptionsSchema, getBillingListSchema } from "./billing.validation.js";
import { getBillingHistorySchema, getTicketBillingSchema } from "./billing.schema.js";
// TODO: auth is disabled for local testing (same as RBAC). Restore with the lines below.
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";

const router: Router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     BillingFilters:
 *       type: object
 *       properties:
 *         team:
 *           type: array
 *           description: Assigned Team (col_ownerid), any of.
 *           items: { type: string }
 *         status:
 *           type: array
 *           description: Status (col_stl_estado__c), any of.
 *           items: { type: string }
 *         client:
 *           type: array
 *           description: Customer / Client (col_stl_farmer_name__c), any of.
 *           items: { type: string }
 *         createdDateFrom:
 *           type: string
 *           format: date
 *           description: Date of Creation (col_createddate) from, inclusive.
 *           example: "2026-10-01"
 *         createdDateTo:
 *           type: string
 *           format: date
 *           description: Date of Creation to (the whole day is included).
 *           example: "2026-11-30"
 *         globalSearch:
 *           type: string
 *           description: >-
 *             Whole-word search over every landing-table column (case-insensitive, any order).
 *             Each word must equal a word of some column: "FAC-000001", "000001", "esperanza",
 *             "2026-10-03" and "2026" match; part of a word ("esper", "0000") does not.
 *             Text with no letters or digits means no filter.
 *           example: "esperanza facturar"
 */

/**
 * @swagger
 * /billing/get-data:
 *   post:
 *     summary: Billing — landing table (paginated, filtered, sorted)
 *     description: >-
 *       tbl_gost_stl_facturacion rows (deleted rows excluded). Default sort: createdDate desc.
 *       Filters combine with AND; values within one multi-select combine with OR.
 *     tags: [Billing]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/BillingFilters'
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
 *                           enum: [ticketNumber, customer, stockpiling, billingAction, team, assignedUser, status, createdDate]
 *                         dir: { type: string, enum: [asc, desc] }
 *     responses:
 *       200:
 *         description: >-
 *           { tickets: [{ id, ticketNumber, customer, stockpiling, billingAction, team,
 *             assignedUser, status, createdDate (ISO timestamp) }],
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
  validate(getBillingListSchema),
  getBillingList,
);

/**
 * @swagger
 * /billing/get-filter-options:
 *   post:
 *     summary: Billing — filter panel dropdown options
 *     description: >-
 *       Distinct Assigned Team, Status and Customer values. Each list is narrowed by the other
 *       active filters and the search box, but not by its own selection.
 *     tags: [Billing]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/BillingFilters'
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
  validate(getBillingFilterOptionsSchema),
  getBillingFilterOptions,
);

/**
 * @swagger
 * /billing/get-billing-details:
 *   post:
 *     summary: Get billing details for a ticket
 *     tags: [Billing]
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
 *                 example: "DEMOFAC00000000001"
 *     responses:
 *       200:
 *         description: Billing details returned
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
  "/get-billing-details",
  // authenticateJwt,
  validate(getTicketBillingSchema),
  getTicketBillingDetails,
);

/**
 * @swagger
 * /billing/get-billing-history:
 *   post:
 *     summary: Get billing history for a ticket
 *     tags: [Billing]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ticketHistoryId]
 *             properties:
 *               ticketHistoryId:
 *                 type: string
 *                 example: "DEMOFAC00000000001"
 *     responses:
 *       200:
 *         description: Billing history returned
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
  "/get-billing-history",
  // authenticateJwt,
  validate(getBillingHistorySchema),
  getBillingHistory,
);

export default router;
