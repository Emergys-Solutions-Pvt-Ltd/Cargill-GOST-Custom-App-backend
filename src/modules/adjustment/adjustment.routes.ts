import { Router } from "express";
import {
  getAdjustmentFilterOptions,
  getAdjustmentList,
  getBankAccountDetails,
  getCountryDetails,
  getHistory,
  getTicketDetails,
} from "./adjustment.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getAdjustmentFilterOptionsSchema,
  getAdjustmentListSchema,
  getBankAccountDetailsSchema,
  getCountryDetailsSchema,
  getHistorySchema,
  getTicketDetailsSchema,
} from "./adjustment.validation.js";
// TODO: auth is disabled for local testing (same as RBAC). Restore with the lines below.
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";

const router: Router = Router();

/**
 * @swagger
 * /adjustment/get-ticket-details:
 *   post:
 *     summary: Adjustment ticket — "Ticket Details" card
 *     tags: [Adjustment]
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
 *                 description: Record id (col_id), 15 or 18 letters/digits.
 *                 example: "DEMORAL00000000001"
 *     responses:
 *       200:
 *         description: >-
 *           { ticketDetails: { ticketId, ticketNumber, client, abNumber, broker, collection,
 *             relatedDocument, adjustmentInstrument, relatedDocumentNumber, currency, rate, total,
 *             adjustmentReason, observations, paymentReviews, adjustmentNumber, requestedBuUser,
 *             lastPaymentUser, assignedEquipment, assignedUser, creationDate, product,
 *             adjustmentConcept, collectorProducer, harvest, requestingSalesRepresentative,
 *             adjustedTons, settlementPaymentAction, status, certificationComment,
 *             paymentControlComments, lastCertificationUser, lastPaymentControlUser } }.
 *           abNumber, requestedBuUser, assignedEquipment, certificationComment,
 *           lastCertificationUser and lastPaymentControlUser are null until mapped.
 *           Also attachmentDetails: [{ attachmentId, fileName, relativePath, contentType,
 *           size (bytes), createdDate }] from tbl_gost_attachment (col_parentid = ticketId), newest first.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: No adjustment ticket with this id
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
  "/get-ticket-details",
  // authenticateJwt,
  validate(getTicketDetailsSchema),
  getTicketDetails,
);

/**
 * @swagger
 * /adjustment/get-country-details:
 *   post:
 *     summary: Adjustment ticket — "Country Details" table (paginated)
 *     description: >-
 *       tbl_gost_stl_pending_payment rows linked to the adjustment
 *       (col_stl_request_adjustment_load__c), oldest first.
 *     tags: [Adjustment]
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
 *                 description: Record id (col_id) of the adjustment.
 *                 example: "DEMORAL00000000001"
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
 *         description: >-
 *           { countryDetails: [{ countryStation, documentNumber, taxId, documentType, detail,
 *             balanceDocument, product, paymentAction, status, excuseInterest, readjustment,
 *             documentDate, maturityDate, daysDelay }],
 *             pagination: { page, pageSize, totalItems, totalPages } }.
 *           An unknown ticketId returns an empty list.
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
  "/get-country-details",
  // authenticateJwt,
  validate(getCountryDetailsSchema),
  getCountryDetails,
);

/**
 * @swagger
 * /adjustment/get-bank-account-details:
 *   post:
 *     summary: Adjustment ticket — farmer bank account ("View Account Details")
 *     description: >-
 *       col_bmcrf_bank_account_1__c, col_bmcrf_cantidad_1__c and col_bmcrf_payment_detail_1__c
 *       of tbl_gost_stl_request_adjustment_load.
 *     tags: [Adjustment]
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
 *                 description: Record id (col_id) of the adjustment.
 *                 example: "DEMORAL00000000001"
 *     responses:
 *       200:
 *         description: "{ bankAccountDetails: { bankAccount, amount, paymentDetail } }"
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: No adjustment ticket with this id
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
  "/get-bank-account-details",
  // authenticateJwt,
  validate(getBankAccountDetailsSchema),
  getBankAccountDetails,
);

/**
 * @swagger
 * /adjustment/get-history:
 *   post:
 *     summary: Adjustment ticket — "View History"
 *     description: >-
 *       tbl_gost_bmcrf_stl_request_adjustment_load__history rows whose col_parentid is the ticket,
 *       newest first. An unknown ticketId returns an empty list.
 *     tags: [Adjustment]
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
 *                 description: Record id (col_id) of the adjustment.
 *                 example: "DEMORAL00000000001"
 *     responses:
 *       200:
 *         description: "{ history: [{ createdDate, createdByName, action }] }"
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
  "/get-history",
  // authenticateJwt,
  validate(getHistorySchema),
  getHistory,
);

/**
 * @swagger
 * components:
 *   schemas:
 *     AdjustmentFilters:
 *       type: object
 *       properties:
 *         team:
 *           type: array
 *           description: Assigned Team (col_stl_team_field__c), any of.
 *           items: { type: string }
 *           example: ["Certification"]
 *         status:
 *           type: array
 *           description: Status (col_stl_status__c), any of.
 *           items: { type: string }
 *         client:
 *           type: array
 *           description: Customer (col_stl_cliente__c), any of.
 *           items: { type: string }
 *         adjustmentConcept:
 *           type: array
 *           description: Adjustment Concept (col_stl_instrumento_de_ajuste__c), any of.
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
 *             Each word must equal a word of some column: "RAL-000001", "000001", "esperanza",
 *             "2026-10-03" and "2026" match; part of a word ("esper", "0000") does not.
 *             Text with no letters or digits means no filter.
 *           example: "esperanza rosario"
 */

/**
 * @swagger
 * /adjustment/get-data:
 *   post:
 *     summary: Adjustments — landing table (paginated, filtered, sorted)
 *     description: >-
 *       tbl_gost_stl_request_adjustment_load rows (deleted rows excluded). Default sort: createdDate desc.
 *       Filters combine with AND; values within one multi-select combine with OR.
 *     tags: [Adjustment]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/AdjustmentFilters'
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
 *                           enum: [ticketNumber, customer, stockpiling, action, adjustmentConcept, team, assignedUser, status, createdDate]
 *                         dir: { type: string, enum: [asc, desc] }
 *     responses:
 *       200:
 *         description: >-
 *           { tickets: [{ id, ticketNumber, customer, stockpiling, action, adjustmentConcept, team,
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
  validate(getAdjustmentListSchema),
  getAdjustmentList,
);

/**
 * @swagger
 * /adjustment/get-filter-options:
 *   post:
 *     summary: Adjustments — filter panel dropdown options
 *     description: >-
 *       Distinct Assigned Team, Status, Customer and Adjustment Concept values. Each list is narrowed
 *       by the other active filters and the search box, but not by its own selection.
 *     tags: [Adjustment]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/AdjustmentFilters'
 *     responses:
 *       200:
 *         description: "{ team: [...], status: [...], client: [...], adjustmentConcept: [...] }"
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
  validate(getAdjustmentFilterOptionsSchema),
  getAdjustmentFilterOptions,
);

export default router;
