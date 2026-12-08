import { Router } from "express";
import { getRtFilterOptions, getRtHistory, getRtList, getRtTicketDetails } from "./rt.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getRtFilterOptionsSchema,
  getRtHistorySchema,
  getRtListSchema,
  getRtTicketDetailsSchema,
} from "./rt.validation.js";
// TODO: auth is disabled for local testing (same as RBAC). Restore with the lines below.
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";

const router: Router = Router();

/**
 * @swagger
 * /rt/get-ticket-details:
 *   post:
 *     summary: RT ticket — "Ticket Details" card
 *     tags: [RT]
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
 *                 example: "DEMORT000000000001"
 *     responses:
 *       200:
 *         description: >-
 *           { ticketDetails: { ticketId, ticketNumber, collection, issuerClient, receiverClient,
 *             conditionForReceivingGoods, brokerInvolved, broker, serviceContract, product, harvest,
 *             freightCharges, commercialDiscount, transferServicesToReceiver, totalKilogramsToTransfer,
 *             creationDate, buName, buObservation, assignedEquipment, assignedUser,
 *             certificationObservation, rt, j7D, nc, ri, status, controlObservation } }
 *           from tbl_gost_stl_rt (assignedEquipment = col_ownerid).
 *           Also attachmentDetails: [{ attachmentId, fileName, relativePath, contentType,
 *           size (bytes), createdDate }] from tbl_gost_attachment (col_parentid = ticketId), newest first.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: No RT ticket with this id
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
  validate(getRtTicketDetailsSchema),
  getRtTicketDetails,
);

/**
 * @swagger
 * /rt/get-history:
 *   post:
 *     summary: RT ticket — "Show History"
 *     description: >-
 *       tbl_gost_bmcrf_stl_rt__history rows whose col_parentid is the ticket, newest first.
 *       An unknown ticketId returns an empty list.
 *     tags: [RT]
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
 *                 description: Record id (col_id) of the RT ticket.
 *                 example: "DEMORT000000000001"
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
  validate(getRtHistorySchema),
  getRtHistory,
);

/**
 * @swagger
 * components:
 *   schemas:
 *     RtFilters:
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
 *           description: Customer = issuing client (col_bmcrf_cliente_emisor_name__c), any of.
 *           items: { type: string }
 *         createdDateFrom:
 *           type: string
 *           format: date
 *           description: Date of Creation from (inclusive).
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
 *             Each word must equal a word of some column: "RT-000001", "000001", "esperanza",
 *             "2026-10-03" and "2026" match; part of a word ("esper", "0000") does not.
 *             Text with no letters or digits means no filter.
 *           example: "esperanza pendiente"
 */

/**
 * @swagger
 * /rt/get-data:
 *   post:
 *     summary: RT — landing table (paginated, filtered, sorted)
 *     description: >-
 *       tbl_gost_stl_rt rows (deleted rows excluded). Default sort: createdDate desc.
 *       Filters combine with AND; values within one multi-select combine with OR.
 *     tags: [RT]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/RtFilters'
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
 *                           enum: [ticketNumber, issuerClient, team, assignedUser, status, createdDate]
 *                         dir: { type: string, enum: [asc, desc] }
 *     responses:
 *       200:
 *         description: >-
 *           { tickets: [{ id, ticketNumber, issuerClient, team, assignedUser, status,
 *             createdDate (ISO timestamp) }],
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
  validate(getRtListSchema),
  getRtList,
);

/**
 * @swagger
 * /rt/get-filter-options:
 *   post:
 *     summary: RT — filter panel dropdown options
 *     description: >-
 *       Distinct Team, Status and Customer values. Each list is narrowed by the other active
 *       filters and the search box, but not by its own selection (so more values can be added).
 *     tags: [RT]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/RtFilters'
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
  validate(getRtFilterOptionsSchema),
  getRtFilterOptions,
);

export default router;
