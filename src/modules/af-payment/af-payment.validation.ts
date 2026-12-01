import Joi from "joi";
import type { GetAfPaymentHistoryBody, GetAfPaymentTicketDetailsBody } from "./af-payment.types.js";

/** Salesforce record id: 15 or 18 letters/digits. */
const sfId = () =>
  Joi.string()
    .trim()
    .pattern(/^[A-Za-z0-9]{15}(?:[A-Za-z0-9]{3})?$/)
    .messages({ "string.pattern.base": "{{#label}} must be a 15 or 18 character record id" });

export const getAfPaymentTicketDetailsSchema = Joi.object<GetAfPaymentTicketDetailsBody>({
  ticketId: sfId().required(),
});

export const getAfPaymentHistorySchema = Joi.object<GetAfPaymentHistoryBody>({
  ticketId: sfId().required(),
});
