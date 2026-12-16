import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  fetchSecondaryElevatorDetails,
  fetchSecondaryTicketDetails,
  fetchSecondaryTicketHistory,
  getSecTicketFilterOptionsService,
  getSecTicketsService,
} from "./secondary-school-payment.service.js";
import type {
  GetSecTicketFilterOptionsBody,
  GetSecTicketsBody,
  SspElevatorDetailsBody,
  SspTicketIdBody,
} from "./secondary-school-payment.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

// ─── Landing page ────────────────────────────────────────────────────────────

/**
 * POST /secondary-school-payment/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, beneficiary?, createdDateFrom?, createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getSecTickets = handler<GetSecTicketsBody>(async (req, res) => {
  const result = await getSecTicketsService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /secondary-school-payment/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], beneficiary: [...] }
 */
export const getSecTicketFilterOptions = handler<GetSecTicketFilterOptionsBody>(
  async (req, res) => {
    const result = await getSecTicketFilterOptionsService(req.body);

    return res.sendResponse(MESSAGES.filterOptionsFetched, result);
  },
);

// ─── Ticket details ──────────────────────────────────────────────────────────

/**
 * POST /secondary-school-payment/get-secondaryschoolticket-details
 * Body: { ticketId } — the record's col_id.
 */
export const getSecondaryTicketDetails = handler<SspTicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;
  const result = await fetchSecondaryTicketDetails({ ticketId });

  if (!result) return res.sendResponse(MESSAGES.notFound);

  return res.sendResponse(MESSAGES.ticketDetailsFetched, result);
});

/**
 * POST /secondary-school-payment/get-secondaryticket-elevator-details
 * Body: { ticketId, page?, pageSize? } — defaults page=1, pageSize=10.
 */
export const getSecondaryElevatorDetails = handler<SspElevatorDetailsBody>(async (req, res) => {
  const { ticketId, page, pageSize } = req.body;
  const result = await fetchSecondaryElevatorDetails({ ticketId, page, pageSize });

  return res.sendResponse(MESSAGES.elevatorDetailsFetched, result);
});

/**
 * POST /secondary-school-payment/get-secondaryticket-history
 * Body: { ticketId } — the record's col_id.
 */
export const getSecondaryTicketHistory = handler<SspTicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;
  const history = await fetchSecondaryTicketHistory({ ticketId });

  return res.sendResponse(MESSAGES.ticketHistoryFetched, history);
});
