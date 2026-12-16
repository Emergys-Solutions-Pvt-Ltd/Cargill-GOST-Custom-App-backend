import Joi from "joi";
import { SEC_TICKET_SORTABLE_COLS } from "./secondary-school-payment.types.js";
import type {
  GetSecTicketFilterOptionsBody,
  GetSecTicketsBody,
  SecTicketSortItem,
  SspElevatorDetailsBody,
  SspTicketIdBody,
} from "./secondary-school-payment.types.js";

// ─── Landing page ────────────────────────────────────────────────────────────

/** Multi-select: a string or an array of strings (each trimmed, max 255 chars), up to 100 values. */
const multiSelect = () =>
  Joi.array().items(Joi.string().trim().max(255)).single().max(100).default([]);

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
  beneficiary: multiSelect(),
  createdDateFrom: dateOnly().optional(),
  createdDateTo: dateOnly().optional(),
  globalSearch: Joi.string().trim().max(200).allow("").optional(),
};

const sortItemSchema = Joi.object<SecTicketSortItem>({
  col: Joi.string()
    .valid(...SEC_TICKET_SORTABLE_COLS)
    .required()
    .messages({ "any.only": `"col" must be one of: ${SEC_TICKET_SORTABLE_COLS.join(", ")}` }),
  dir: Joi.string().lowercase().valid("asc", "desc").required(),
});

/** Landing table: page ≥ 1 (default 1), pageSize 1–100 (default 10), up to 5 sort columns. */
export const getSecTicketsSchema = Joi.object<GetSecTicketsBody>({
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
  sort: Joi.array().items(sortItemSchema).max(5).default([]),
  ...filterFields,
});

export const getSecTicketFilterOptionsSchema = Joi.object<GetSecTicketFilterOptionsBody>({
  ...filterFields,
});

// ─── Ticket details ──────────────────────────────────────────────────────────

/** Ticket id only (details, history). */
export const sspTicketIdSchema = Joi.object<SspTicketIdBody>({
  ticketId: Joi.string().trim().max(255).required(),
});

/** Elevator details for a ticket, paginated. */
export const getElevatorDetailsSchema = Joi.object<SspElevatorDetailsBody>({
  ticketId: Joi.string().trim().max(255).required(),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
});
