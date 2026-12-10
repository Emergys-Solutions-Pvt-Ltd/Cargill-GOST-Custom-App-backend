import { Router } from "express";
import {
  getDailyActionFilterOptions,
  getDailyActionList,
} from "./daily-action-entry.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getDailyActionFilterOptionsSchema,
  getDailyActionListSchema,
} from "./daily-action-entry.validation.js";
// TODO: auth is disabled for local testing (same as RBAC). Restore with the lines below.
// import { authenticateJwt } from "../../middlewares/auth.middleware.js";

const router: Router = Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     DailyActionFilters:
 *       type: object
 *       properties:
 *         team:
 *           type: array
 *           description: Team (col_bmcrf_team__c), any of.
 *           items: { type: string }
 *           example: ["Payment"]
 *         status:
 *           type: array
 *           description: Status (col_bmcrf_status__c), any of.
 *           items: { type: string }
 *         subsidiary:
 *           type: array
 *           description: Subsidiary (col_bmcrf_country_station__c), any of.
 *           items: { type: string }
 *         farmerName:
 *           type: string
 *           description: Farmer Name contains this text (case-insensitive).
 *           example: "esperanza"
 *         assignedUser:
 *           type: string
 *           description: Assigned User contains this text (case-insensitive).
 *         createdDateFrom:
 *           type: string
 *           format: date
 *           description: Date (col_createdateclone__c) from, inclusive.
 *           example: "2026-10-01"
 *         createdDateTo:
 *           type: string
 *           format: date
 *           description: Date (col_createdateclone__c) to, inclusive.
 *           example: "2026-11-30"
 *         globalSearch:
 *           type: string
 *           description: >-
 *             Whole-word search over every landing-table column (case-insensitive, any order).
 *             Each word must equal a word of some column: "DAT-000001", "000001", "esperanza",
 *             "2026-10-01" and "2026" match; part of a word ("esper", "0000") does not.
 *             Text with no letters or digits means no filter.
 *           example: "rosario payment"
 */

/**
 * @swagger
 * /daily-action-entries/get-data:
 *   post:
 *     summary: Daily Action Entries — landing table (paginated, filtered, sorted)
 *     description: >-
 *       tbl_gost_stl_daily_action_ticket rows (deleted rows excluded). Default sort: createdDate desc.
 *       Filters combine with AND; values within one multi-select combine with OR.
 *     tags: [Daily Action Entries]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/DailyActionFilters'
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
 *                           enum: [ticketNumber, subsidiary, farmerName, createdDate, status, team, assignedUser]
 *                         dir: { type: string, enum: [asc, desc] }
 *     responses:
 *       200:
 *         description: >-
 *           { tickets: [{ id, ticketNumber, subsidiary, farmerName, createdDate (YYYY-MM-DD),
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
router.post(
  "/get-data",
  // authenticateJwt,
  validate(getDailyActionListSchema),
  getDailyActionList,
);

/**
 * @swagger
 * /daily-action-entries/get-filter-options:
 *   post:
 *     summary: Daily Action Entries — filter panel dropdown options
 *     description: >-
 *       Distinct Team, Status and Subsidiary values. Each list is narrowed by the other active
 *       filters and the search box, but not by its own selection (so more values can be added).
 *       Farmer Name and Assigned User are text boxes, so they have no option list.
 *     tags: [Daily Action Entries]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/DailyActionFilters'
 *     responses:
 *       200:
 *         description: "{ team: [...], status: [...], subsidiary: [...] }"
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
  // authenticateJwt,
  validate(getDailyActionFilterOptionsSchema),
  getDailyActionFilterOptions,
);

export default router;
