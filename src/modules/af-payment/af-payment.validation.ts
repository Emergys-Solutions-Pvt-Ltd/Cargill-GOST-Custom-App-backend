import Joi from "joi";
import type {
  GetAfPaymentBankAccountDetailsBody,
  GetAfPaymentHistoryBody,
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
