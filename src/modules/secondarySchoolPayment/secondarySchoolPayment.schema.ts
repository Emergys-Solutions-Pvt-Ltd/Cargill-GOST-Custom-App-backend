import Joi from "joi";
import type { SspElevatorDetailsBody, SspTicketIdBody } from "./secondarySchoolPayment.types.js";

/** Ticket id only (details, history). */
export const sspTicketIdSchema = Joi.object<SspTicketIdBody>({
  spptTicketId: Joi.string().trim().max(255).required(),
});

/** Elevator details for a ticket, paginated. */
export const getElevatorDetailsSchema = Joi.object<SspElevatorDetailsBody>({
  spptTicketId: Joi.string().trim().max(255).required(),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
});
