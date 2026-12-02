import { Router } from "express";
import {
  getAfPaymentBankAccountDetails,
  getAfPaymentHistory,
  getAfPaymentStockpilingDetails,
  getAfPaymentTicketDetails,
} from "./af-payment.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getAfPaymentBankAccountDetailsSchema,
  getAfPaymentHistorySchema,
  getAfPaymentStockpilingDetailsSchema,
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
 *           Also attachmentDetails: [{ attachmentId, fileName, relativePath, contentType,
 *           size (bytes), createdDate }] from tbl_gost_attachment (col_parentid = ticketId), newest first.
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
 * /af-payment/get-stockpiling-details:
 *   post:
 *     summary: AF Payment ticket — "Stockpiling Details" table (paginated)
 *     description: >-
 *       tbl_gost_stl_pago_af_line rows linked to the AF payment (col_bmcrf_stl_pago_af__c),
 *       oldest first.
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
 *           { stockpilingDetails: [{ lineId, stockpiling, documentNumber, typeOfAdvance,
 *             ticketValidation, action, paymentPriority }],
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
  "/get-stockpiling-details",
  // authenticateJwt,
  validate(getAfPaymentStockpilingDetailsSchema),
  getAfPaymentStockpilingDetails,
);

/**
 * @swagger
 * /af-payment/get-bank-account-details:
 *   post:
 *     summary: AF Payment ticket — bank account details
 *     description: >-
 *       col_bmcrf_bank_account_1__c, col_bmcrf_cantidad_1__c and col_bmcrf_payment_detail_1__c
 *       of tbl_gost_stl_pago_af.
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
 *         description: "{ bankAccountDetails: { bankAccount, quantity, paymentDetail } }"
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
  "/get-bank-account-details",
  // authenticateJwt,
  validate(getAfPaymentBankAccountDetailsSchema),
  getAfPaymentBankAccountDetails,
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
