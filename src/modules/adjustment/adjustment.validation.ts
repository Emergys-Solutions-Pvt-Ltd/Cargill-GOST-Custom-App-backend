import Joi from "joi";
import type {
  GetBankAccountDetailsBody,
  GetCountryDetailsBody,
  GetHistoryBody,
  GetTicketDetailsBody,
} from "./adjustment.types.js";

/** Salesforce record id: 15 or 18 letters/digits. */
const sfId = () =>
  Joi.string()
    .trim()
    .pattern(/^[A-Za-z0-9]{15}(?:[A-Za-z0-9]{3})?$/)
    .messages({ "string.pattern.base": "{{#label}} must be a 15 or 18 character record id" });

const positiveInt = () => Joi.number().integer().positive();

export const getTicketDetailsSchema = Joi.object<GetTicketDetailsBody>({
  ticketId: sfId().required(),
});

/** Country Details table: page ≥ 1 (default 1), pageSize 1–100 (default 10). */
export const getCountryDetailsSchema = Joi.object<GetCountryDetailsBody>({
  ticketId: sfId().required(),
  page: positiveInt().default(1),
  pageSize: positiveInt().max(100).default(10),
});

export const getBankAccountDetailsSchema = Joi.object<GetBankAccountDetailsBody>({
  ticketId: sfId().required(),
});

export const getHistorySchema = Joi.object<GetHistoryBody>({
  ticketId: sfId().required(),
});
