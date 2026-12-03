import Joi from "joi";
import type {
  PaginatedTicketBody,
  PaymentTicketIdBody,
  PendingPaymentIdBody,
} from "./payment-ticket.types.js";

export const getPaymentTicketDetailsSchema = Joi.object<PaymentTicketIdBody>({
  ticketId: Joi.string().trim().max(255).required(),
});

/** Used by get-country-details. */
export const getPaginatedTicketSchema = Joi.object<PaginatedTicketBody>({
  ticketId: Joi.string().trim().max(255).required(),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
});

/** Used by get-pending-payment-details. */
export const getPendingPaymentDetailsSchema = Joi.object<PendingPaymentIdBody>({
  pendingPaymentId: Joi.string().trim().max(255).required(),
});
