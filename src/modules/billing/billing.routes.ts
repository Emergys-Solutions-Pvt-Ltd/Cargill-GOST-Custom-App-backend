import { Router } from "express";
import { getBillingHistory, getTicketBillingDetails } from "./billing.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { getBillingHistorySchema, getTicketBillingSchema } from "./billing.schema.js";
// TODO: auth is disabled for local testing (same as RBAC). Restore with the lines below.
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";

const router: Router = Router();

/**
 * @swagger
 * /billing/get-billing-details:
 *   post:
 *     summary: Get billing details for a ticket
 *     tags: [Billing]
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
 *                 example: "DEMOFAC00000000001"
 *     responses:
 *       200:
 *         description: Billing details returned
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
  "/get-billing-details",
  // authenticateJwt,
  validate(getTicketBillingSchema),
  getTicketBillingDetails,
);

/**
 * @swagger
 * /billing/get-billing-history:
 *   post:
 *     summary: Get billing history for a ticket
 *     tags: [Billing]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ticketHistoryId]
 *             properties:
 *               ticketHistoryId:
 *                 type: string
 *                 example: "DEMOFAC00000000001"
 *     responses:
 *       200:
 *         description: Billing history returned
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
  "/get-billing-history",
  // authenticateJwt,
  validate(getBillingHistorySchema),
  getBillingHistory,
);

export default router;
