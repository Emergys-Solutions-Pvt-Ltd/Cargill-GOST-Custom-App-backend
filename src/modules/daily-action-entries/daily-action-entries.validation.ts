import Joi from "joi";
import { DAILY_ACTION_SORTABLE_COLS } from "./daily-action-entries.types.js";
import type {
  DailyActionSortItem,
  GetDailyActionFilterOptionsBody,
  GetDailyActionListBody,
  TicketIdBody,
  TicketListBody,
} from "./daily-action-entries.types.js";

// ─── Landing page ────────────────────────────────────────────────────────────

/** Multi-select: a string or an array of strings (each trimmed, max 255 chars), up to 100 values. */
const multiSelect = () =>
  Joi.array().items(Joi.string().trim().max(255)).single().max(100).default([]);

/** Text box: trimmed, max 255 chars; "" means no filter. */
const textBox = () => Joi.string().trim().max(255).allow("").optional();

/** Calendar date, YYYY-MM-DD (kept as text; Joi's isoDate() would turn it into a timestamp). */
const dateOnly = () =>
  Joi.string()
    .trim()
    .pattern(/^\d{4}-\d{2}-\d{2}$/)
    .custom((value: string, helpers) => {
      const d = new Date(`${value}T00:00:00Z`);
      const valid =
        !value.startsWith("0000") && // JS accepts year 0, Postgres does not (500 otherwise)
        !Number.isNaN(d.getTime()) &&
        d.toISOString().startsWith(value);
      return valid ? value : helpers.error("string.pattern.base");
    })
    .messages({ "string.pattern.base": "{{#label}} must be a date in YYYY-MM-DD format" });

/** Filter panel + search box — shared by get-data and get-filter-options. */
const filterFields = {
  team: multiSelect(),
  status: multiSelect(),
  subsidiary: multiSelect(),
  farmerName: textBox(),
  assignedUser: textBox(),
  createdDateFrom: dateOnly().optional(),
  createdDateTo: dateOnly().optional(),
  globalSearch: Joi.string().trim().max(200).allow("").optional(),
};

const sortItemSchema = Joi.object<DailyActionSortItem>({
  col: Joi.string()
    .valid(...DAILY_ACTION_SORTABLE_COLS)
    .required()
    .messages({ "any.only": `"col" must be one of: ${DAILY_ACTION_SORTABLE_COLS.join(", ")}` }),
  dir: Joi.string().lowercase().valid("asc", "desc").required(),
});

/** Landing table: page ≥ 1 (default 1), pageSize 1–100 (default 10), up to 5 sort columns. */
export const getDailyActionListSchema = Joi.object<GetDailyActionListBody>({
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
  sort: Joi.array().items(sortItemSchema).max(5).default([]),
  ...filterFields,
});

export const getDailyActionFilterOptionsSchema = Joi.object<GetDailyActionFilterOptionsBody>({
  ...filterFields,
});

// ─── Ticket details ──────────────────────────────────────────────────────────

// Daily Action ticket's Salesforce id (tbl_gost_stl_daily_action_ticket.col_id)
const ticketId = () => Joi.string().trim().max(255).required();

/** get-ticket-details, get-attachments, get-history: { ticketId } */
export const getTicketDetailsSchema = Joi.object<TicketIdBody>({
  ticketId: ticketId(),
});

/** Drill-down sections: { ticketId, page?, pageSize? } — a page past the end returns an empty list. */
export const getTicketListSchema = Joi.object<TicketListBody>({
  ticketId: ticketId(),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
});
