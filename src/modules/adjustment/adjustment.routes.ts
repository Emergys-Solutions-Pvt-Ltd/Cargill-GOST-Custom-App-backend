import { Router } from "express";
import {
  getBankAccountDetails,
  getCountryDetails,
  getHistory,
  getTicketDetails,
} from "./adjustment.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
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

export default router;
