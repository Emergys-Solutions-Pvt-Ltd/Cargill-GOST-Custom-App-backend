import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  getPaymentTicketFilterOptionsService,
  getPaymentTicketsService,
} from "./payment-ticket.service.js";
import type {
  GetPaymentTicketFilterOptionsBody,
  GetPaymentTicketsBody,
} from "./payment-ticket.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

/**
 * POST /payment-ticket/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, client?, createdDateFrom?, createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getPaymentTickets = handler<GetPaymentTicketsBody>(async (req, res) => {
  const result = await getPaymentTicketsService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /payment-ticket/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], client: [...] }
 */
export const getPaymentTicketFilterOptions = handler<GetPaymentTicketFilterOptionsBody>(
  async (req, res) => {
    const result = await getPaymentTicketFilterOptionsService(req.body);

    return res.sendResponse(MESSAGES.filterOptionsFetched, result);
  },
);
