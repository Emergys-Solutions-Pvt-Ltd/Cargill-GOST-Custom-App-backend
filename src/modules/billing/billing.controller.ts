import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  fetchBillingHistory,
  fetchTicketBillingDetails,
  getBillingFilterOptionsService,
  getBillingListService,
} from "./billing.service.js";
import type {
  GetBillingFilterOptionsBody,
  GetBillingListBody,
  TicketBillingParams,
  billingHistoryParams,
} from "./billing.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

/**
 * POST /billing/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, client?, createdDateFrom?, createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getBillingList = handler<GetBillingListBody>(async (req, res) => {
  const result = await getBillingListService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /billing/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], client: [...] }
 */
export const getBillingFilterOptions = handler<GetBillingFilterOptionsBody>(async (req, res) => {
  const result = await getBillingFilterOptionsService(req.body);

  return res.sendResponse(MESSAGES.filterOptionsFetched, result);
});

/**
 * POST /billing/get-billing-details
 * Body: { ticketId } (validated by Joi)
 * Returns 200 with an empty array when the ticket has no billing rows.
 */
export const getTicketBillingDetails = handler<TicketBillingParams>(async (req, res) => {
  const { ticketId } = req.body;
  const billingDetails = await fetchTicketBillingDetails({ ticketId });

  return res.sendResponse(MESSAGES.billingDetailsFetched, billingDetails);
});

/**
 * POST /billing/get-billing-history
 * Body: { ticketHistoryId } (validated by Joi)
 * Returns 200 with an empty array when the ticket has no history rows.
 */
export const getBillingHistory = handler<billingHistoryParams>(async (req, res) => {
  const { ticketHistoryId } = req.body;
  const billingHistory = await fetchBillingHistory({ ticketHistoryId });

  return res.sendResponse(MESSAGES.billingHistoryFetched, billingHistory);
});
