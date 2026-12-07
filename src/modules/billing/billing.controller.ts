import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import type { ParamsDictionary } from "express-serve-static-core";
import type { TicketBillingParams, billingHistoryParams } from "./billing.types.js";
import { fetchBillingHistory, fetchTicketBillingDetails } from "./billing.service.js";

/**
 * POST /billing/get-billing-details
 * Body: { ticketId } (validated by Joi)
 * Returns 200 with an empty `billingDetails` array when the ticket has no billing rows.
 */
export const getTicketBillingDetails = asyncWrapper<ParamsDictionary, unknown, TicketBillingParams>(
  async (req, res) => {
  const { ticketId } = req.body;
  const billingDetails = await fetchTicketBillingDetails({ ticketId });

  return res.sendResponse(MESSAGES.billingDetailsFetched, billingDetails);
  },
);

/**
 * POST /billing/get-billing-history
 * Body: { ticketHistoryId } (validated by Joi)
 * Returns 200 with an empty `billingHistory` array when the ticket has no history rows.
 */
export const getBillingHistory = asyncWrapper<ParamsDictionary, unknown, billingHistoryParams>(
  async (req, res) => {
    const { ticketHistoryId } = req.body;
    const billingHistory = await fetchBillingHistory({ ticketHistoryId });

    return res.sendResponse(MESSAGES.billingHistoryFetched, billingHistory);
  },
);
