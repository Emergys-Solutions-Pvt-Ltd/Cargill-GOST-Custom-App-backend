import { Router } from "express";
import {
  getPaymentTicketFilterOptions,
  getPaymentTickets,
} from "./payment-ticket.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getPaymentTicketFilterOptionsSchema,
  getPaymentTicketsSchema,
} from "./payment-ticket.validation.js";
// TODO: auth is disabled for local testing (same as RBAC). Restore with the lines below.
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";

const router: Router = Router();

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
 *       tbl_gost_stl_payment_ticket rows (deleted rows excluded). Default sort: createdDate desc.
 *       Filters combine with AND; values within one multi-select combine with OR.
 *     tags: [Payment Ticket]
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
router.post(
  "/get-data",
  // authenticateJwt,
  validate(getPaymentTicketsSchema),
  getPaymentTickets,
);

/**
 * @swagger
 * /payment-ticket/get-filter-options:
 *   post:
 *     summary: Payment Ticket Pending — filter panel dropdown options
 *     description: >-
 *       Distinct Team, Status and Client values. Each list is narrowed by the other active
 *       filters and the search box, but not by its own selection (so more values can be added).
 *     tags: [Payment Ticket]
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
  // authenticateJwt,
  validate(getPaymentTicketFilterOptionsSchema),
  getPaymentTicketFilterOptions,
);

export default router;
