import { Router } from "express";
import { getAfPaymentHistory, getAfPaymentTicketDetails } from "./af-payment.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getAfPaymentHistorySchema,
  getAfPaymentTicketDetailsSchema,
} from "./af-payment.validation.js";
// TODO: auth is disabled for local testing (same as RBAC). Restore with the lines below.
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";

const router: Router = Router();

/**
 * @swagger
 * /af-payment/get-ticket-details:
 *   post:
 *     summary: AF Payment ticket — "Ticket Details" card
 *     tags: [AF Payment]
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
 *                 example: "DEMOPAF00000000001"
 *     responses:
 *       200:
 *         description: >-
 *           { ticketDetails: { ticketId, ticketNumber, assignedEquipment, client, buName, abNumber,
 *             creationDate (YYYY-MM-DD), countryStation, customerBankAccounts, assignedUser, status,
 *             buObservation, paymentObservation, paymentControlObservation } } from tbl_gost_stl_pago_af.
 *           customerBankAccounts is null until mapped.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       404:
 *         description: No AF payment ticket with this id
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
  validate(getAfPaymentTicketDetailsSchema),
  getAfPaymentTicketDetails,
);

/**
 * @swagger
 * /af-payment/get-history:
 *   post:
 *     summary: AF Payment ticket — "Show History"
 *     description: >-
 *       tbl_gost_bmcrf_stl_pago_af__history rows whose col_parentid is the ticket, newest first.
 *       An unknown ticketId returns an empty list.
 *     tags: [AF Payment]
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
 *                 description: Record id (col_id) of the AF payment.
 *                 example: "DEMOPAF00000000001"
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
  validate(getAfPaymentHistorySchema),
  getAfPaymentHistory,
);

export default router;
