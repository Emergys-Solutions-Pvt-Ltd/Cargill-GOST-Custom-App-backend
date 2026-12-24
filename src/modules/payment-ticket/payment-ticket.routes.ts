import { Router } from "express";
import {
  getCountryDetails,
  getHistoryDetails,
  getPaymentTicketDetails,
  getPaymentTicketFilterOptions,
  getPaymentTickets,
  getPendingPaymentDetails,
} from "./payment-ticket.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getPaginatedTicketSchema,
  getPaymentTicketDetailsSchema,
  getPendingPaymentDetailsSchema,
} from "./payment-ticket.schema.js";
import {
  getPaymentTicketFilterOptionsSchema,
  getPaymentTicketsSchema,
} from "./payment-ticket.validation.js";
// TODO: authorization (role check) is disabled for now; authentication is on. Restore the
// commented-out authorize import, ROLES and authorize(...) lines below together.
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
// import { authorize } from "../../middlewares/authorize.middleware.js";

const router: Router = Router();

// ═══ Landing page ══════════════════════════════════════════════════════════════════

/**
 * @swagger
 * components:
 *   schemas:
 *     PaymentTicketFilters:
 *       type: object
 *       properties:
 *         team:
 *           type: array
 *           items: { type: string }
 *           example: ["Control"]
 *         status:
 *           type: array
 *           items: { type: string }
 *         client:
 *           type: array
 *           items: { type: string }
 *         createdDateFrom:
 *           type: string
 *           format: date
 *           example: "2026-10-01"
 *         createdDateTo:
 *           type: string
 *           format: date
 *           example: "2026-11-30"
 *         globalSearch:
 *           type: string
 *           description: >-
 *             Whole-word search over every landing-table column (case-insensitive, any order).
 *             Each word must equal a word of some column: "PTK-000001", "000001", "esperanza",
 *             "2026-10-02" and "2026" match; part of a word ("esper", "0000") does not.
 *             Text with no letters or digits means no filter.
 *           example: "esperanza rosario"
 */

/**
 * @swagger
 * /payment-ticket/get-data:
 *   post:
 *     summary: Payment Ticket Pending — landing table (paginated, filtered, sorted)
 *     description: >-
 *       tbl_gost_stl_payment_ticket rows. Default sort: createdDate desc.
 *       Filters combine with AND; values within one multi-select combine with OR.
 *     tags: [Payment Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/PaymentTicketFilters'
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
 *                           enum: [ticketNumber, client, countryStation, paymentPriority, team, assignedUser, status, createdDate]
 *                         dir: { type: string, enum: [asc, desc] }
 *     responses:
 *       200:
 *         description: >-
 *           { tickets: [{ id, ticketNumber, client, countryStation, paymentPriority, team,
 *             assignedUser, status, createdDate (YYYY-MM-DD) }],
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
router.post("/get-data", authenticateJwt, validate(getPaymentTicketsSchema), getPaymentTickets);

/**
 * @swagger
 * /payment-ticket/get-filter-options:
 *   post:
 *     summary: Payment Ticket Pending — filter panel dropdown options
 *     description: >-
 *       Distinct Team, Status and Client values. Each list is narrowed by the other active
 *       filters and the search box, but not by its own selection (so more values can be added).
 *     tags: [Payment Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PaymentTicketFilters'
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
  authenticateJwt,
  validate(getPaymentTicketFilterOptionsSchema),
  getPaymentTicketFilterOptions,
);

// ═══ Ticket details page ═══════════════════════════════════════════════════════════

// const ROLES = {
//   ADMIN: ["sysadmin"],
//   NON_ADMIN: ["user"],
// } as const;

/**
 * @swagger
 * /payment-ticket/get-details:
 *   post:
 *     summary: Get payment ticket details and attachments
 *     tags: [Payment Tickets]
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
 *                 description: Payment ticket record id (col_id)
 *                 example: "DEMOPTK00000000001"
 *     responses:
 *       200:
 *         description: Payment ticket details returned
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
 *         description: Payment ticket not found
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
  "/get-details",
  authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getPaymentTicketDetailsSchema, "body"),
  getPaymentTicketDetails,
);

/**
 * @swagger
 * /payment-ticket/get-country-details:
 *   post:
 *     summary: Get pending-payment (country) lines for a payment ticket
 *     tags: [Payment Tickets]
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
 *                 description: Payment ticket record id (col_id)
 *                 example: "DEMOPTK00000000001"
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
 *         description: Paginated country details ({ countryDetails, pagination })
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
  "/get-country-details",
  authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getPaginatedTicketSchema, "body"),
  getCountryDetails,
);

/**
 * @swagger
 * /payment-ticket/get-pending-payment-details:
 *   post:
 *     summary: Get pending-payment details for a payment ticket
 *     tags: [Payment Tickets]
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
 *                 description: Payment ticket record id (col_id); matched against pending payment col_bmcrf_stl_payment_ticket__c
 *                 example: "DEMOPTK00000000001"
 *     responses:
 *       200:
 *         description: Pending payment details returned
 *         content:
 *           application/json:
 *             schema:
 *               allOf:
 *                 - $ref: '#/components/schemas/SuccessResponse'
 *                 - type: object
 *                   properties:
 *                     message:
 *                       example: "Pending payment details fetched successfully."
 *                     data:
 *                       $ref: '#/components/schemas/PendingPaymentDetail'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       404:
 *         description: No pending payment found for this payment ticket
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
  "/get-pending-payment-details",
  authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getPendingPaymentDetailsSchema, "body"),
  getPendingPaymentDetails,
);

/**
 * @swagger
 * /payment-ticket/get-history-details:
 *   post:
 *     summary: Get change history for a payment ticket (newest first)
 *     tags: [Payment Tickets]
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
 *                 description: Payment ticket record id (col_id)
 *                 example: "DEMOPTK00000000001"
 *     responses:
 *       200:
 *         description: History entries returned (empty array if none)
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
  "/get-history-details",
  authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getPaymentTicketDetailsSchema, "body"),
  getHistoryDetails,
);

export default router;
