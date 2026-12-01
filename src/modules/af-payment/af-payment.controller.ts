import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import type { MessageConfig } from "../../types/common.js";
import { isErrorResult } from "../../types/common.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  getAfPaymentHistoryService,
  getAfPaymentTicketDetailsService,
} from "./af-payment.service.js";
import type {
  GetAfPaymentHistoryBody,
  GetAfPaymentTicketDetailsBody,
  GetAfPaymentTicketDetailsError,
} from "./af-payment.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

const TICKET_ERRORS: Record<GetAfPaymentTicketDetailsError, MessageConfig> = {
  NOT_FOUND: MESSAGES.afPaymentNotFound,
};

/**
 * POST /af-payment/get-ticket-details
 * Body: { ticketId } — the record id (col_id).
 * Returns: { ticketDetails: {...} }
 */
export const getAfPaymentTicketDetails = handler<GetAfPaymentTicketDetailsBody>(
  async (req, res) => {
    const result = await getAfPaymentTicketDetailsService(req.body.ticketId);

    if (isErrorResult<GetAfPaymentTicketDetailsError>(result))
      return res.sendResponse(TICKET_ERRORS[result.error]);

    return res.sendResponse(MESSAGES.ticketDetailsFetched, result);
  },
);

/**
 * POST /af-payment/get-history — "Show History".
 * Body: { ticketId }
 * Returns: { history: [{ createdDate, createdByName, action }] }, newest first
 */
export const getAfPaymentHistory = handler<GetAfPaymentHistoryBody>(async (req, res) => {
  const result = await getAfPaymentHistoryService(req.body.ticketId);

  return res.sendResponse(MESSAGES.historyFetched, result);
});
