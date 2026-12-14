import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import type { MessageConfig } from "../../types/common.js";
import { isErrorResult } from "../../types/common.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  getAdjustmentFilterOptionsService,
  getAdjustmentListService,
  getBankAccountDetailsService,
  getCountryDetailsService,
  getHistoryService,
  getTicketDetailsService,
} from "./adjustment.service.js";
import type {
  GetAdjustmentFilterOptionsBody,
  GetAdjustmentListBody,
  GetBankAccountDetailsBody,
  GetCountryDetailsBody,
  GetHistoryBody,
  GetTicketDetailsBody,
  GetTicketDetailsError,
} from "./adjustment.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

const TICKET_ERRORS: Record<GetTicketDetailsError, MessageConfig> = {
  NOT_FOUND: MESSAGES.adjustmentNotFound,
};

/**
 * POST /adjustment/get-ticket-details
 * Body: { ticketId } — the record id (col_id).
 * Returns: { ticketDetails: {...}, attachmentDetails: [...] }
 */
export const getTicketDetails = handler<GetTicketDetailsBody>(async (req, res) => {
  const result = await getTicketDetailsService(req.body.ticketId);

  if (isErrorResult<GetTicketDetailsError>(result))
    return res.sendResponse(TICKET_ERRORS[result.error]);

  return res.sendResponse(MESSAGES.ticketDetailsFetched, result);
});

/**
 * POST /adjustment/get-country-details
 * Body: { ticketId, page?, pageSize? } — defaults page 1, 10 rows.
 * Returns: { countryDetails: [...], pagination }
 */
export const getCountryDetails = handler<GetCountryDetailsBody>(async (req, res) => {
  const { ticketId, page, pageSize } = req.body;
  const result = await getCountryDetailsService({ ticketId, page, pageSize });

  return res.sendResponse(MESSAGES.countryDetailsFetched, result);
});

/**
 * POST /adjustment/get-bank-account-details — "View Account Details".
 * Body: { ticketId }
 * Returns: { bankAccountDetails: { "Bank Account 1", "Amount 1", "Payment Detail 1", … "Payment Detail 15" } }
 */
export const getBankAccountDetails = handler<GetBankAccountDetailsBody>(async (req, res) => {
  const result = await getBankAccountDetailsService(req.body.ticketId);

  if (isErrorResult<GetTicketDetailsError>(result))
    return res.sendResponse(TICKET_ERRORS[result.error]);

  return res.sendResponse(MESSAGES.bankAccountDetailsFetched, result);
});

/**
 * POST /adjustment/get-history — "View History".
 * Body: { ticketId }
 * Returns: { history: [{ createdDate, createdByName, action }] }, newest first
 */
export const getHistory = handler<GetHistoryBody>(async (req, res) => {
  const result = await getHistoryService(req.body.ticketId);

  return res.sendResponse(MESSAGES.historyFetched, result);
});

/**
 * POST /adjustment/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, client?, adjustmentConcept?, createdDateFrom?,
 *         createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getAdjustmentList = handler<GetAdjustmentListBody>(async (req, res) => {
  const result = await getAdjustmentListService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /adjustment/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], client: [...], adjustmentConcept: [...] }
 */
export const getAdjustmentFilterOptions = handler<GetAdjustmentFilterOptionsBody>(async (req, res) => {
  const result = await getAdjustmentFilterOptionsService(req.body);

  return res.sendResponse(MESSAGES.filterOptionsFetched, result);
});
