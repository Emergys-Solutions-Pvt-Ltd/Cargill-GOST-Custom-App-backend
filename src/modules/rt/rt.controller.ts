import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import type { MessageConfig } from "../../types/common.js";
import { isErrorResult } from "../../types/common.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import { getRtHistoryService, getRtTicketDetailsService } from "./rt.service.js";
import type {
  GetRtHistoryBody,
  GetRtTicketDetailsBody,
  GetRtTicketDetailsError,
} from "./rt.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

const TICKET_ERRORS: Record<GetRtTicketDetailsError, MessageConfig> = {
  NOT_FOUND: MESSAGES.rtNotFound,
};

/**
 * POST /rt/get-ticket-details
 * Body: { ticketId } — the record id (col_id).
 * Returns: { ticketDetails: {...}, attachmentDetails: [...] }
 */
export const getRtTicketDetails = handler<GetRtTicketDetailsBody>(async (req, res) => {
  const result = await getRtTicketDetailsService(req.body.ticketId);

  if (isErrorResult<GetRtTicketDetailsError>(result))
    return res.sendResponse(TICKET_ERRORS[result.error]);

  return res.sendResponse(MESSAGES.ticketDetailsFetched, result);
});

/**
 * POST /rt/get-history — "Show History".
 * Body: { ticketId }
 * Returns: { history: [{ createdDate, createdByName, action }] }, newest first
 */
export const getRtHistory = handler<GetRtHistoryBody>(async (req, res) => {
  const result = await getRtHistoryService(req.body.ticketId);

  return res.sendResponse(MESSAGES.historyFetched, result);
});
