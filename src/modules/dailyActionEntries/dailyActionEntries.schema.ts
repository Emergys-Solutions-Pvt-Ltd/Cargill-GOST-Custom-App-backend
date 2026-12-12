import Joi from "joi";
import type { TicketIdBody, TicketListBody } from "./dailyActionEntries.types.js";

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
