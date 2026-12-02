import { Router } from "express";
import {
  getSecondaryElevatorDetails,
  getSecondaryTicketDetails,
  getSecondaryTicketHistory,
} from "./secondarySchoolPayment.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { getElevatorDetailsSchema, sspTicketIdSchema } from "./secondarySchoolPayment.schema.js";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";

const router: Router = Router();

const ROLES = {
  NON_ADMIN: ["user"],
} as const;

/**
 * @swagger
 * /secondary-school-payment/get-secondaryschoolticket-details:
 *   get:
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
 *             required: [spptTicketId]
 *             properties:
 *               spptTicketId:
 *                 type: string
 *                 description: Record col_id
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
router.get(
  "/get-secondaryschoolticket-details",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(sspTicketIdSchema, "body"),
  getSecondaryTicketDetails,
);

/**
 * @swagger
 * /secondary-school-payment/get-secondaryticket-elevator-details:
 *   get:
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
 *             required: [spptTicketId]
 *             properties:
 *               spptTicketId:
 *                 type: string
 *                 description: Record col_id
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
router.get(
  "/get-secondaryticket-elevator-details",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(getElevatorDetailsSchema, "body"),
  getSecondaryElevatorDetails,
);

/**
 * @swagger
 * /secondary-school-payment/get-secondaryticket-history:
 *   get:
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
 *             required: [spptTicketId]
 *             properties:
 *               spptTicketId:
 *                 type: string
 *                 description: Record col_id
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
router.get(
  "/get-secondaryticket-history",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(sspTicketIdSchema, "body"),
  getSecondaryTicketHistory,
);

export default router;
