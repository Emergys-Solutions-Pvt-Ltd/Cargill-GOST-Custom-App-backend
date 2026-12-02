import Joi from "joi";
import type { GetRtHistoryBody, GetRtTicketDetailsBody } from "./rt.types.js";

/** Salesforce record id: 15 or 18 letters/digits. */
const sfId = () =>
  Joi.string()
    .trim()
    .pattern(/^[A-Za-z0-9]{15}(?:[A-Za-z0-9]{3})?$/)
    .messages({ "string.pattern.base": "{{#label}} must be a 15 or 18 character record id" });

export const getRtTicketDetailsSchema = Joi.object<GetRtTicketDetailsBody>({
  ticketId: sfId().required(),
});

export const getRtHistorySchema = Joi.object<GetRtHistoryBody>({
  ticketId: sfId().required(),
});
