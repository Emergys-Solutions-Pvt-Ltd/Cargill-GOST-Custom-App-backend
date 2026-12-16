import { Router } from "express";
import {
  getCountryDetails,
  getHistoryDetails,
  getPaymentTicketDetails,
  getPendingPaymentDetails,
} from "./payment-ticket.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getPaginatedTicketSchema,
  getPaymentTicketDetailsSchema,
  getPendingPaymentDetailsSchema,
} from "./payment-ticket.schema.js";
// TODO: auth is disabled for local testing (same as RBAC). Restore with the lines below.
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";
// import { authorize } from "../../middlewares/authorize.middleware.js";

const router: Router = Router();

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
  // authenticateJwt,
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
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getPaginatedTicketSchema, "body"),
  getCountryDetails,
);

/**
 * @swagger
 * /payment-ticket/get-pending-payment-details:
 *   post:
 *     summary: Get details of a single pending-payment line (opened from country details)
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
 *                 description: Pending-payment line id (the "id" returned by get-country-details)
 *                 example: "DEMOPPY00000000001"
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
 *         description: Pending payment line not found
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
  // authenticateJwt,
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
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getPaymentTicketDetailsSchema, "body"),
  getHistoryDetails,
);

export default router;
