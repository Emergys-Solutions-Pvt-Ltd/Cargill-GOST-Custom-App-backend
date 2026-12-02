import { Router } from "express";
import { getRtHistory, getRtTicketDetails } from "./rt.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { getRtHistorySchema, getRtTicketDetailsSchema } from "./rt.validation.js";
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
 *           from tbl_gost_stl_rt. assignedEquipment is null until mapped.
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

export default router;
