import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import type { MessageConfig } from "../../types/common.js";
import { isErrorResult } from "../../types/common.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  getRtFilterOptionsService,
  getRtHistoryService,
  getRtListService,
  getRtTicketDetailsService,
} from "./rt.service.js";
import type {
  GetRtFilterOptionsBody,
  GetRtHistoryBody,
  GetRtListBody,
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

/**
 * POST /rt/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, client?, createdDateFrom?, createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getRtList = handler<GetRtListBody>(async (req, res) => {
  const result = await getRtListService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /rt/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], client: [...] }
 */
export const getRtFilterOptions = handler<GetRtFilterOptionsBody>(async (req, res) => {
  const result = await getRtFilterOptionsService(req.body);

  return res.sendResponse(MESSAGES.filterOptionsFetched, result);
});
