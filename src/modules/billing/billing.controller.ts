import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import { fetchBillingHistory, fetchTicketBillingDetails } from "./billing.service.js";
import type { TicketBillingParams, billingHistoryParams } from "./billing.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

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
