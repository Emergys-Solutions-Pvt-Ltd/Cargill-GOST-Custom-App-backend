import { Router } from "express";
import { getRtTicketDetails } from "./rt.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { getRtTicketDetailsSchema } from "./rt.validation.js";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";

const router: Router = Router();

/**
 * @swagger
 * /rt/get-ticket-details:
 *   post:
 *     summary: RT ticket — "Ticket Details" card and attachments
 *     description: >-
 *       Every field of the RT Detail Page mapping (tbl_gost_stl_rt), plus the files attached to
 *       the ticket (tbl_gost_attachment, col_parentid = ticketId), newest first.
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
 *             certificationObservation, rt, j7D, nc, ri, status, controlObservation },
 *             attachmentDetails: [{ attachmentId, fileName, relativePath, contentType,
 *             size (bytes), createdDate }] }
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Missing or invalid token
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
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
  authenticateJwt,
  validate(getRtTicketDetailsSchema),
  getRtTicketDetails,
);

export default router;
