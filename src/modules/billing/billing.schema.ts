import Joi from "joi";
import type { TicketBillingParams , billingHistoryParams} from "./billing.types.js";

export const getTicketBillingSchema = Joi.object<TicketBillingParams>({
  ticketId: Joi.string().trim().required(),
});

export const getBillingHistorySchema = Joi.object<billingHistoryParams>({
  ticketHistoryId: Joi.string().trim().required(),
});
