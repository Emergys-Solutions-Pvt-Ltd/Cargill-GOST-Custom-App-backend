import { Router } from "express";
import {
  getSecondaryElevatorDetails,
  getSecondaryTicketDetails,
  getSecondaryTicketHistory,
  getSecTicketFilterOptions,
  getSecTickets,
} from "./secondary-school-payment.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getElevatorDetailsSchema,
  getSecTicketFilterOptionsSchema,
  getSecTicketsSchema,
  sspTicketIdSchema,
} from "./secondary-school-payment.validation.js";
// TODO: authorization (role check) is disabled for now; authentication is on. Restore the
// commented-out authorize import, ROLES and authorize(...) lines below together.
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
// import { authorize } from "../../middlewares/authorize.middleware.js";

const router: Router = Router();

// const ROLES = {
//   NON_ADMIN: ["user"],
// } as const;

// ─── Landing page ────────────────────────────────────────────────────────────

/**
 * @swagger
 * components:
 *   schemas:
 *     SecTicketFilters:
 *       type: object
 *       properties:
 *         team:
 *           type: array
 *           description: Assigned Team (col_bmcrf_sec_equipo__c), any of.
 *           items: { type: string }
 *           example: ["Payment"]
 *         status:
 *           type: array
 *           description: Status (col_bmcrf_sec_estado__c), any of.
 *           items: { type: string }
 *           example: ["Pendiente"]
 *         beneficiary:
 *           type: array
 *           description: Beneficiary (col_bmcrf_secpp_beneficiario__c), any of.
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
 *             Each word must equal a word of some column: "PSE-000010", "000010", "rossi",
 *             "2026-11-17" and "2026" match; part of a word ("ross", "0000") does not.
 *             Text with no letters or digits means no filter.
 *           example: "rossi payment"
 */

/**
 * @swagger
 * /secondary-school-payment/get-data:
 *   post:
 *     summary: Secondary School Payment Ticket — landing table (paginated, filtered, sorted)
 *     description: >-
 *       tbl_gost_stl_pendiente_secundaria rows. Default sort: createdDate desc.
 *       Filters combine with AND; values within one multi-select combine with OR.
 *     tags: [Secondary School Payment]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/SecTicketFilters'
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
 *                           enum: [ticketNumber, broker, beneficiary, createdDate, status, team, assignedUser]
 *                         dir: { type: string, enum: [asc, desc] }
 *     responses:
 *       200:
 *         description: >-
 *           { tickets: [{ id, ticketNumber, broker, beneficiary, createdDate (YYYY-MM-DD),
 *             status, team, assignedUser }],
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
router.post("/get-data", authenticateJwt, validate(getSecTicketsSchema), getSecTickets);

/**
 * @swagger
 * /secondary-school-payment/get-filter-options:
 *   post:
 *     summary: Secondary School Payment Ticket — filter panel dropdown options
 *     description: >-
 *       Distinct Team, Status and Beneficiary values. Each list is narrowed by the other active
 *       filters and the search box, but not by its own selection (so more values can be added).
 *     tags: [Secondary School Payment]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/SecTicketFilters'
 *     responses:
 *       200:
 *         description: "{ team: [...], status: [...], beneficiary: [...] }"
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
  validate(getSecTicketFilterOptionsSchema),
  getSecTicketFilterOptions,
);

// ─── Ticket details ──────────────────────────────────────────────────────────

/**
 * @swagger
 * /secondary-school-payment/get-secondaryschoolticket-details:
 *   post:
 *     summary: Secondary school payment ticket details (record, attachments)
 *     tags: [Secondary School Payment]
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
 *                 description: Record col_id
 *                 example: DEMOPSE00000000001
 *     responses:
 *       200:
 *         description: Ticket details returned
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       404:
 *         description: Ticket not found
 *       422:
 *         description: Validation error
 */
router.post(
  "/get-secondaryschoolticket-details",
  authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(sspTicketIdSchema, "body"),
  getSecondaryTicketDetails,
);

/**
 * @swagger
 * /secondary-school-payment/get-secondaryticket-elevator-details:
 *   post:
 *     summary: Paginated elevator details for a secondary school payment ticket
 *     tags: [Secondary School Payment]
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
 *                 description: Secondary school payment ticket col_id; matched against payment_secundaria_ticket col_secpen_bmcrf_stl_payment_sec__c
 *                 example: DEMOPSE00000000001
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
 *         description: Elevator detail rows + pagination (empty rows if none)
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       422:
 *         description: Validation error
 */
router.post(
  "/get-secondaryticket-elevator-details",
  authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getElevatorDetailsSchema, "body"),
  getSecondaryElevatorDetails,
);

/**
 * @swagger
 * /secondary-school-payment/get-secondaryticket-history:
 *   post:
 *     summary: Field-change history for a secondary school payment ticket
 *     tags: [Secondary School Payment]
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
 *                 description: Record col_id
 *                 example: DEMOPSE00000000001
 *     responses:
 *       200:
 *         description: Ticket history returned (empty array if no history)
 *       401:
 *         description: Unauthorized
 *       403:
 *         description: Forbidden
 *       422:
 *         description: Validation error
 */
router.post(
  "/get-secondaryticket-history",
  authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(sspTicketIdSchema, "body"),
  getSecondaryTicketHistory,
);

export default router;
