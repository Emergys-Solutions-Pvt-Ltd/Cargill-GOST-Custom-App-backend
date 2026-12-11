import Joi from "joi";
import { AF_PAYMENT_SORTABLE_COLS } from "./af-payment.types.js";
import type {
  AfPaymentSortItem,
  GetAfPaymentBankAccountDetailsBody,
  GetAfPaymentFilterOptionsBody,
  GetAfPaymentHistoryBody,
  GetAfPaymentListBody,
  GetAfPaymentStockpilingDetailsBody,
  GetAfPaymentTicketDetailsBody,
} from "./af-payment.types.js";

/** Salesforce record id: 15 or 18 letters/digits. */
const sfId = () =>
  Joi.string()
    .trim()
    .pattern(/^[A-Za-z0-9]{15}(?:[A-Za-z0-9]{3})?$/)
    .messages({ "string.pattern.base": "{{#label}} must be a 15 or 18 character record id" });

export const getAfPaymentTicketDetailsSchema = Joi.object<GetAfPaymentTicketDetailsBody>({
  ticketId: sfId().required(),
});

const positiveInt = () => Joi.number().integer().positive();

/** Stockpiling Details table: page ≥ 1 (default 1), pageSize 1–100 (default 10). */
export const getAfPaymentStockpilingDetailsSchema = Joi.object<GetAfPaymentStockpilingDetailsBody>({
  ticketId: sfId().required(),
  page: positiveInt().default(1),
  pageSize: positiveInt().max(100).default(10),
});

export const getAfPaymentBankAccountDetailsSchema = Joi.object<GetAfPaymentBankAccountDetailsBody>({
  ticketId: sfId().required(),
});

export const getAfPaymentHistorySchema = Joi.object<GetAfPaymentHistoryBody>({
  ticketId: sfId().required(),
});

// ─── Landing page ───────────────────────────────────────────────────────────────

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
  client: multiSelect(),
  createdDateFrom: dateOnly().optional(),
  createdDateTo: dateOnly().optional(),
  globalSearch: Joi.string().trim().max(200).allow("").optional(),
};

const sortItemSchema = Joi.object<AfPaymentSortItem>({
  col: Joi.string()
    .valid(...AF_PAYMENT_SORTABLE_COLS)
    .required()
    .messages({ "any.only": `"col" must be one of: ${AF_PAYMENT_SORTABLE_COLS.join(", ")}` }),
  dir: Joi.string().lowercase().valid("asc", "desc").required(),
});

/** Landing table: page ≥ 1 (default 1), pageSize 1–100 (default 10), up to 5 sort columns. */
export const getAfPaymentListSchema = Joi.object<GetAfPaymentListBody>({
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
  sort: Joi.array().items(sortItemSchema).max(5).default([]),
  ...filterFields,
});

export const getAfPaymentFilterOptionsSchema = Joi.object<GetAfPaymentFilterOptionsBody>({
  ...filterFields,
});
