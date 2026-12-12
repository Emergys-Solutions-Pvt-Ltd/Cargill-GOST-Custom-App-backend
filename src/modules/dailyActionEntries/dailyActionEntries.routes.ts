import { Router } from "express";
import {
  getTicketDetails,
  getAuthorizationSalesOutstanding,
  getBalanceProducer,
  getServicesPendingBills,
  getBillPendingFreights,
  getUnsoldStocks,
  getAttachments,
  getHistory,
} from "./dailyActionEntries.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { getTicketDetailsSchema, getTicketListSchema } from "./dailyActionEntries.schema.js";
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";
// import { authorize } from "../../middlewares/authorize.middleware.js";

const router: Router = Router();

// const ROLES = {
//   ADMIN: ["sysadmin"],
//   NON_ADMIN: ["user"],
// } as const;

/**
 * @swagger
 * components:
 *   schemas:
 *     DaePagination:
 *       type: object
 *       properties:
 *         total: { type: integer, example: 23 }
 *         page: { type: integer, example: 1 }
 *         pageSize: { type: integer, example: 10 }
 *         totalPages: { type: integer, example: 3 }
 *         hasNextPage: { type: boolean, example: true }
 *         hasPrevPage: { type: boolean, example: false }
 *     DaeTicketDetails:
 *       type: object
 *       properties:
 *         id: { type: string, description: col_id }
 *         "Ticket Number": { type: string, nullable: true, description: "Ticket Number — col_name" }
 *         "Subsidiary": { type: string, nullable: true, description: col_bmcrf_country_station__c }
 *         "Farmer Name": { type: string, nullable: true, description: col_bmcrf_farmer_name__c }
 *         "Status": { type: string, nullable: true, description: col_bmcrf_status__c }
 *         "Date": { type: string, format: date, nullable: true, description: "YYYY-MM-DD — col_createdateclone__c" }
 *         "Team": { type: string, nullable: true, description: col_bmcrf_team__c }
 *         "Assigned User": { type: string, nullable: true, description: col_bmcrf_assigned_user__c }
 *         "Assigned User Name": { type: string, nullable: true, description: col_bmcrf_assigned_user_name__c }
 *         "Existing Ticket": { type: string, nullable: true, description: col_stl_daily_action_ticket_existing__c }
 *         "Certification Observations": { type: string, nullable: true, description: col_bmcrf_certification_observation__c }
 *         "Settlement Observations": { type: string, nullable: true, description: col_bmcrf_settlement_observation__c }
 *         "Control Observations": { type: string, nullable: true, description: col_bmcrf_control_observation__c }
 *         "Payment Observations": { type: string, nullable: true, description: col_bmcrf_payment_observation__c }
 *         "BU Observations": { type: string, nullable: true, description: col_bmcrf_observations__c }
 *         "Payment Control Observation": { type: string, nullable: true, description: col_bmcrf_payment_control_observation__c }
 *         "Last Assigned User": { type: string, nullable: true, description: col_bmcrf_last_assigned_user__c }
 *         "Last BU User": { type: string, nullable: true, description: col_bmcrf_last_bu_user__c }
 *         "Last Certification User": { type: string, nullable: true, description: col_bmcrf_last_certification_user__c }
 *         "Last Settlement User": { type: string, nullable: true, description: col_bmcrf_last_settlement_user__c }
 *         "Last Control User": { type: string, nullable: true, description: col_bmcrf_last_control_user__c }
 *         "Last Payment User": { type: string, nullable: true, description: col_bmcrf_last_payment_user__c }
 *         "Last Payment Control User": { type: string, nullable: true, description: col_bmcrf_last_payment_control_user__c }
 *         "Approval Submitted On": { type: string, nullable: true, description: col_bmcrf_approval_submitted_on__c }
 *     DaeAuthorizationSalesOutstandingItem:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         "Sales Number": { type: string, nullable: true, description: col_bmcrf_sales_number__c }
 *         "Sales Type": { type: string, nullable: true, description: col_bmcrf_sales_type__c }
 *         "SLIP Number": { type: string, nullable: true, description: "SLIP Number — col_bmcrf_sales_date__c (per mapping)" }
 *         "Product": { type: string, nullable: true, description: col_bmcrf_product__c }
 *         "Peak Year": { type: string, nullable: true, description: col_bmcrf_peak_year__c }
 *         "Sales Price": { type: number, nullable: true, description: col_bmcrf_sales_price__c }
 *         "Tons Pending to Settle": { type: number, nullable: true, description: col_bmcrf_tons_pending_to_settle__c }
 *         "Available Tons": { type: number, nullable: true, description: col_bmcrf_tons_avalaible__c }
 *         "Tons to be Settled": { type: number, nullable: true, description: col_bmcrf_tons_to_be_settled__c }
 *         "Settlement Action": { type: string, nullable: true, description: col_bmcrf_settlement_action__c }
 *         "Payment Action": { type: string, nullable: true, description: col_bmcrf_payment_action__c }
 *         "Priority Payment": { type: string, nullable: true, description: col_bmcrf_priority_payment1__c }
 *     DaeBalanceProducerItem:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         "Doc Number": { type: number, nullable: true, description: col_bmcrf_doc_number__c }
 *         "Subsidiary": { type: string, nullable: true, description: col_bmcrf_subsidiary__c }
 *         "Doc Type": { type: string, nullable: true, description: col_bmcrf_doc_type__c }
 *         "Balance": { type: number, nullable: true, description: col_bmcrf_doc_balance__c }
 *         "State": { type: string, nullable: true, description: col_bmcrf_state__c }
 *         "Detail": { type: string, nullable: true, description: col_bmcrf_detail__c }
 *         "Billing Type": { type: string, nullable: true, description: col_bmcrf_facturacion_type__c }
 *         "Product": { type: string, nullable: true, description: col_bmcrf_product__c }
 *         "Peak Year": { type: string, nullable: true, description: col_bmcrf_harvest__c }
 *         "Action": { type: string, nullable: true, description: col_bmcrf_action__c }
 *         "Settlement Exchange Value": { type: number, nullable: true, description: col_bmcrf_settlement_exchange_value__c }
 *         "Payment Value To Apply": { type: number, nullable: true, description: col_bmcrf_payments_value_to_apply__c }
 *         "Excuse interest": { type: boolean, nullable: true, description: col_bmcrf_isexcuseinterest__c }
 *         "Readjustment": { type: boolean, nullable: true, description: col_bmcrf_isreadjustment__c }
 *     DaeServicesPendingBillItem:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         "Subsidiary": { type: string, nullable: true, description: col_bmcrf_subsidiary__c }
 *         "Certificate (CPG)": { type: number, nullable: true, description: "Certificate (CPG) — col_bmcrf_certificate__c" }
 *         "Receipt Type": { type: string, nullable: true, description: col_bmcrf_receipt_type__c }
 *         "Grain": { type: string, nullable: true, description: col_bmcrf_grain__c }
 *         "Peak Year": { type: string, nullable: true, description: col_bmcrf_harvest__c }
 *         "Kgs Certificated": { type: number, nullable: true, description: col_bmcrf_kg_certificates__c }
 *         "Check In": { type: string, nullable: true, description: col_bmcrf_check_in__c }
 *         "Exchange": { type: string, nullable: true, description: col_bmcrf_exchange__c }
 *     DaeBillPendingFreightItem:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         "Subsidiary": { type: string, nullable: true, description: col_bmcrf_subsidiary__c }
 *         "Certificate (CPG)": { type: number, nullable: true, description: "Certificate (CPG) — col_bmcrf_cpg__c" }
 *         "Receipt Type": { type: string, nullable: true, description: col_bmcrf_tp_receipt__c }
 *         "Grain": { type: string, nullable: true, description: col_bmcrf_product__c }
 *         "Peak Year": { type: string, nullable: true, description: col_bmcrf_harvest__c }
 *         "Kgs Certificated": { type: number, nullable: true, description: col_bmcrf_net_kilos__c }
 *         "Check In": { type: string, nullable: true, description: col_bmcrf_check_in__c }
 *         "Exchange": { type: string, nullable: true, description: col_bmcrf_exchange__c }
 *     DaeUnsoldStockItem:
 *       type: object
 *       properties:
 *         id: { type: string }
 *         "Elevator": { type: string, nullable: true, description: col_bmcrf_elevator__c }
 *         "Product": { type: string, nullable: true, description: col_bmcrf_product__c }
 *         "Subtype": { type: string, nullable: true, description: col_bmcrf_subtype__c }
 *         "Peak Year": { type: string, nullable: true, description: col_bmcrf_harvest__c }
 *         "Kilos Cert": { type: number, nullable: true, description: col_bmcrf_kilos_cert__c }
 *     DaeAttachment:
 *       type: object
 *       properties:
 *         attachmentId: { type: string, description: col_id }
 *         fileName: { type: string, nullable: true, description: col_name }
 *         contentType: { type: string, nullable: true, description: col_contenttype }
 *         fileSize: { type: number, nullable: true, description: "Bytes — col_bodylength" }
 *         relativePath: { type: string, nullable: true, description: "S3 key (col_s3relativepath); pass it to POST /tickets/download for a pre-signed URL" }
 *         createdDate: { type: string, format: date-time, nullable: true }
 *         createdBy: { type: string, nullable: true }
 *   responses:
 *     DaeTicketNotFound:
 *       description: No (non-deleted) Daily Action ticket with this ticketId
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 *     DaeUnauthorized:
 *       description: Missing or invalid Bearer token
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 *     DaeForbidden:
 *       description: Caller's role is not allowed on this route
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 *     DaeValidationError:
 *       description: Validation error
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/ErrorResponse'
 */

/**
 * @swagger
 * /daily-action-entries/get-ticket-details:
 *   post:
 *     summary: Daily Action Entries — ticket details (header + attachments)
 *     description: >-
 *       The ticket header and its attachment list. Drill-down sections (authorization sales
 *       outstanding, balance producer, ...) come from their own paginated endpoints.
 *     tags: [Daily Action Entries]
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
 *                 example: "DEMODAT00000000001"
 *     responses:
 *       200:
 *         description: Ticket details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string }
 *                 data:
 *                   type: object
 *                   properties:
 *                     ticket:
 *                       $ref: '#/components/schemas/DaeTicketDetails'
 *                     attachments:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/DaeAttachment'
 *       401:
 *         $ref: '#/components/responses/DaeUnauthorized'
 *       403:
 *         $ref: '#/components/responses/DaeForbidden'
 *       404:
 *         $ref: '#/components/responses/DaeTicketNotFound'
 *       422:
 *         $ref: '#/components/responses/DaeValidationError'
 */
router.post(
  "/get-ticket-details",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getTicketDetailsSchema),
  getTicketDetails,
);

/**
 * @swagger
 * /daily-action-entries/get-authorization-sales-outstanding:
 *   post:
 *     summary: Daily Action Entries — authorization sales outstanding drill-down
 *     description: >-
 *       Paginated rows of tbl_gost_stl_authorization_sales_outstanding for the ticket.
 *     tags: [Daily Action Entries]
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
 *                 example: "DEMODAT00000000001"
 *               page:
 *                 type: integer
 *                 minimum: 1
 *                 default: 1
 *                 example: 1
 *               pageSize:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 100
 *                 default: 10
 *                 example: 10
 *     responses:
 *       200:
 *         description: One page of rows
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string }
 *                 data:
 *                   type: object
 *                   properties:
 *                     authorizationSalesOutstanding:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/DaeAuthorizationSalesOutstandingItem'
 *                     pagination:
 *                       $ref: '#/components/schemas/DaePagination'
 *       401:
 *         $ref: '#/components/responses/DaeUnauthorized'
 *       403:
 *         $ref: '#/components/responses/DaeForbidden'
 *       404:
 *         $ref: '#/components/responses/DaeTicketNotFound'
 *       422:
 *         $ref: '#/components/responses/DaeValidationError'
 */
router.post(
  "/get-authorization-sales-outstanding",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getTicketListSchema),
  getAuthorizationSalesOutstanding,
);

/**
 * @swagger
 * /daily-action-entries/get-balance-producer:
 *   post:
 *     summary: Daily Action Entries — balance producer drill-down
 *     tags: [Daily Action Entries]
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
 *                 example: "DEMODAT00000000001"
 *               page:
 *                 type: integer
 *                 minimum: 1
 *                 default: 1
 *                 example: 1
 *               pageSize:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 100
 *                 default: 10
 *                 example: 10
 *     responses:
 *       200:
 *         description: One page of rows from tbl_gost_stl_balance_producer
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string }
 *                 data:
 *                   type: object
 *                   properties:
 *                     balanceProducer:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/DaeBalanceProducerItem'
 *                     pagination:
 *                       $ref: '#/components/schemas/DaePagination'
 *       401:
 *         $ref: '#/components/responses/DaeUnauthorized'
 *       403:
 *         $ref: '#/components/responses/DaeForbidden'
 *       404:
 *         $ref: '#/components/responses/DaeTicketNotFound'
 *       422:
 *         $ref: '#/components/responses/DaeValidationError'
 */
router.post(
  "/get-balance-producer",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getTicketListSchema),
  getBalanceProducer,
);

/**
 * @swagger
 * /daily-action-entries/get-services-pending-bills:
 *   post:
 *     summary: Daily Action Entries — services pending bills drill-down
 *     tags: [Daily Action Entries]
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
 *                 example: "DEMODAT00000000001"
 *               page:
 *                 type: integer
 *                 minimum: 1
 *                 default: 1
 *                 example: 1
 *               pageSize:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 100
 *                 default: 10
 *                 example: 10
 *     responses:
 *       200:
 *         description: One page of rows from tbl_gost_stl_services_pending_bill
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string }
 *                 data:
 *                   type: object
 *                   properties:
 *                     servicesPendingBills:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/DaeServicesPendingBillItem'
 *                     pagination:
 *                       $ref: '#/components/schemas/DaePagination'
 *       401:
 *         $ref: '#/components/responses/DaeUnauthorized'
 *       403:
 *         $ref: '#/components/responses/DaeForbidden'
 *       404:
 *         $ref: '#/components/responses/DaeTicketNotFound'
 *       422:
 *         $ref: '#/components/responses/DaeValidationError'
 */
router.post(
  "/get-services-pending-bills",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getTicketListSchema),
  getServicesPendingBills,
);

/**
 * @swagger
 * /daily-action-entries/get-bill-pending-freights:
 *   post:
 *     summary: Daily Action Entries — bill pending freights drill-down
 *     tags: [Daily Action Entries]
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
 *                 example: "DEMODAT00000000001"
 *               page:
 *                 type: integer
 *                 minimum: 1
 *                 default: 1
 *                 example: 1
 *               pageSize:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 100
 *                 default: 10
 *                 example: 10
 *     responses:
 *       200:
 *         description: One page of rows from tbl_gost_stl_bill_pending_freights
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string }
 *                 data:
 *                   type: object
 *                   properties:
 *                     billPendingFreights:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/DaeBillPendingFreightItem'
 *                     pagination:
 *                       $ref: '#/components/schemas/DaePagination'
 *       401:
 *         $ref: '#/components/responses/DaeUnauthorized'
 *       403:
 *         $ref: '#/components/responses/DaeForbidden'
 *       404:
 *         $ref: '#/components/responses/DaeTicketNotFound'
 *       422:
 *         $ref: '#/components/responses/DaeValidationError'
 */
router.post(
  "/get-bill-pending-freights",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getTicketListSchema),
  getBillPendingFreights,
);

/**
 * @swagger
 * /daily-action-entries/get-unsold-stocks:
 *   post:
 *     summary: Daily Action Entries — unsold stocks drill-down
 *     tags: [Daily Action Entries]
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
 *                 example: "DEMODAT00000000001"
 *               page:
 *                 type: integer
 *                 minimum: 1
 *                 default: 1
 *                 example: 1
 *               pageSize:
 *                 type: integer
 *                 minimum: 1
 *                 maximum: 100
 *                 default: 10
 *                 example: 10
 *     responses:
 *       200:
 *         description: One page of rows from tbl_gost_stl_unsold_stocks
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string }
 *                 data:
 *                   type: object
 *                   properties:
 *                     unsoldStocks:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/DaeUnsoldStockItem'
 *                     pagination:
 *                       $ref: '#/components/schemas/DaePagination'
 *       401:
 *         $ref: '#/components/responses/DaeUnauthorized'
 *       403:
 *         $ref: '#/components/responses/DaeForbidden'
 *       404:
 *         $ref: '#/components/responses/DaeTicketNotFound'
 *       422:
 *         $ref: '#/components/responses/DaeValidationError'
 */
router.post(
  "/get-unsold-stocks",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getTicketListSchema),
  getUnsoldStocks,
);

/**
 * @swagger
 * /daily-action-entries/get-attachments:
 *   post:
 *     summary: Daily Action Entries — ticket attachments
 *     description: >-
 *       Non-deleted rows of tbl_gost_attachment whose col_parentid is the ticket id, newest first.
 *       To open a file, pass its attachmentId and relativePath to POST /tickets/download.
 *     tags: [Daily Action Entries]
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
 *                 example: "DEMODAT00000000001"
 *     responses:
 *       200:
 *         description: Attachments of the ticket (empty array when none)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string }
 *                 data:
 *                   type: object
 *                   properties:
 *                     attachments:
 *                       type: array
 *                       items:
 *                         $ref: '#/components/schemas/DaeAttachment'
 *       401:
 *         $ref: '#/components/responses/DaeUnauthorized'
 *       403:
 *         $ref: '#/components/responses/DaeForbidden'
 *       404:
 *         $ref: '#/components/responses/DaeTicketNotFound'
 *       422:
 *         $ref: '#/components/responses/DaeValidationError'
 */
router.post(
  "/get-attachments",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getTicketDetailsSchema),
  getAttachments,
);

/**
 * @swagger
 * /daily-action-entries/get-history:
 *   post:
 *     summary: Daily Action Entries — ticket history ("View History")
 *     description: >-
 *       Rows of tbl_gost_stl_daily_action_ticket__history whose col_parentid is the ticket id,
 *       newest first (col_seq breaks ties). Not paginated. Same shape as the other modules' history APIs.
 *     tags: [Daily Action Entries]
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
 *                 example: "DEMODAT00000000001"
 *     responses:
 *       200:
 *         description: History of the ticket (empty array when none)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Daily action ticket history fetched successfully." }
 *                 data:
 *                   type: object
 *                   properties:
 *                     history:
 *                       type: array
 *                       items:
 *                         type: object
 *                         properties:
 *                           createdDate:
 *                             type: string
 *                             format: date-time
 *                             nullable: true
 *                             example: "2026-10-03T10:00:00.000Z"
 *                           createdByName:
 *                             type: string
 *                             nullable: true
 *                             example: "Diego Fernandez"
 *                           action:
 *                             type: string
 *                             nullable: true
 *                             example: "Changed Status from Pendiente to En Proceso"
 *       401:
 *         $ref: '#/components/responses/DaeUnauthorized'
 *       403:
 *         $ref: '#/components/responses/DaeForbidden'
 *       404:
 *         $ref: '#/components/responses/DaeTicketNotFound'
 *       422:
 *         $ref: '#/components/responses/DaeValidationError'
 */
router.post(
  "/get-history",
  // authenticateJwt,
  // authorize(...ROLES.NON_ADMIN),
  validate(getTicketDetailsSchema),
  getHistory,
);

export default router;
