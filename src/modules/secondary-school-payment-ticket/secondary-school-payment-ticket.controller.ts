import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  getSecTicketFilterOptionsService,
  getSecTicketsService,
} from "./secondary-school-payment-ticket.service.js";
import type {
  GetSecTicketFilterOptionsBody,
  GetSecTicketsBody,
} from "./secondary-school-payment-ticket.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

/**
 * POST /secondary-school-payment-ticket/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, beneficiary?, createdDateFrom?, createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getSecTickets = handler<GetSecTicketsBody>(async (req, res) => {
  const result = await getSecTicketsService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /secondary-school-payment-ticket/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], beneficiary: [...] }
 */
export const getSecTicketFilterOptions = handler<GetSecTicketFilterOptionsBody>(async (req, res) => {
  const result = await getSecTicketFilterOptionsService(req.body);

  return res.sendResponse(MESSAGES.filterOptionsFetched, result);
});
