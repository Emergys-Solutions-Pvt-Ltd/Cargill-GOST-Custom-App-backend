import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  fetchAttachments,
  fetchAuthorizationSalesOutstanding,
  fetchBalanceProducer,
  fetchBillPendingFreights,
  fetchHistory,
  fetchServicesPendingBills,
  fetchTicketDetails,
  fetchUnsoldStocks,
  getDailyActionFilterOptionsService,
  getDailyActionListService,
} from "./daily-action-entries.service.js";
import type {
  GetDailyActionFilterOptionsBody,
  GetDailyActionListBody,
  TicketIdBody,
  TicketListBody,
} from "./daily-action-entries.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

// ─── Landing page ────────────────────────────────────────────────────────────

/**
 * POST /daily-action-entries/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, subsidiary?, farmerName?, assignedUser?,
 *         createdDateFrom?, createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getDailyActionList = handler<GetDailyActionListBody>(async (req, res) => {
  const result = await getDailyActionListService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /daily-action-entries/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], subsidiary: [...] }
 */
export const getDailyActionFilterOptions = handler<GetDailyActionFilterOptionsBody>(
  async (req, res) => {
    const result = await getDailyActionFilterOptionsService(req.body);

    return res.sendResponse(MESSAGES.filterOptionsFetched, result);
  },
);

// ─── Ticket details ──────────────────────────────────────────────────────────

/**
 * POST /daily-action-entries/get-ticket-details
 * Body: { ticketId }
 * Returns: { ticket, attachments }
 */
export const getTicketDetails = handler<TicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;
  const result = await fetchTicketDetails({ ticketId });
  if (!result) return res.sendResponse(MESSAGES.dailyActionTicketNotFound);
  return res.sendResponse(MESSAGES.dailyActionTicketDetailsFetched, result);
});

/**
 * POST /daily-action-entries/get-authorization-sales-outstanding
 * Body: { ticketId, page, pageSize }
 */
export const getAuthorizationSalesOutstanding = handler<TicketListBody>(async (req, res) => {
  const { ticketId, page, pageSize } = req.body;
  const result = await fetchAuthorizationSalesOutstanding({ ticketId, page, pageSize });
  if (!result) return res.sendResponse(MESSAGES.dailyActionTicketNotFound);
  return res.sendResponse(MESSAGES.authorizationSalesOutstandingFetched, result);
});

/**
 * POST /daily-action-entries/get-balance-producer
 * Body: { ticketId, page, pageSize }
 */
export const getBalanceProducer = handler<TicketListBody>(async (req, res) => {
  const { ticketId, page, pageSize } = req.body;
  const result = await fetchBalanceProducer({ ticketId, page, pageSize });
  if (!result) return res.sendResponse(MESSAGES.dailyActionTicketNotFound);
  return res.sendResponse(MESSAGES.balanceProducerFetched, result);
});

/**
 * POST /daily-action-entries/get-services-pending-bills
 * Body: { ticketId, page, pageSize }
 */
export const getServicesPendingBills = handler<TicketListBody>(async (req, res) => {
  const { ticketId, page, pageSize } = req.body;
  const result = await fetchServicesPendingBills({ ticketId, page, pageSize });
  if (!result) return res.sendResponse(MESSAGES.dailyActionTicketNotFound);
  return res.sendResponse(MESSAGES.servicesPendingBillsFetched, result);
});

/**
 * POST /daily-action-entries/get-bill-pending-freights
 * Body: { ticketId, page, pageSize }
 */
export const getBillPendingFreights = handler<TicketListBody>(async (req, res) => {
  const { ticketId, page, pageSize } = req.body;
  const result = await fetchBillPendingFreights({ ticketId, page, pageSize });
  if (!result) return res.sendResponse(MESSAGES.dailyActionTicketNotFound);
  return res.sendResponse(MESSAGES.billPendingFreightsFetched, result);
});

/**
 * POST /daily-action-entries/get-unsold-stocks
 * Body: { ticketId, page, pageSize }
 */
export const getUnsoldStocks = handler<TicketListBody>(async (req, res) => {
  const { ticketId, page, pageSize } = req.body;
  const result = await fetchUnsoldStocks({ ticketId, page, pageSize });
  if (!result) return res.sendResponse(MESSAGES.dailyActionTicketNotFound);
  return res.sendResponse(MESSAGES.unsoldStocksFetched, result);
});

/**
 * POST /daily-action-entries/get-attachments
 * Body: { ticketId }
 */
export const getAttachments = handler<TicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;
  const result = await fetchAttachments({ ticketId });
  if (!result) return res.sendResponse(MESSAGES.dailyActionTicketNotFound);
  return res.sendResponse(MESSAGES.dailyActionTicketAttachmentsFetched, result);
});

/**
 * POST /daily-action-entries/get-history
 * Body: { ticketId }
 * Returns: { history } — newest first
 */
export const getHistory = handler<TicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;
  const result = await fetchHistory({ ticketId });
  if (!result) return res.sendResponse(MESSAGES.dailyActionTicketNotFound);
  return res.sendResponse(MESSAGES.dailyActionTicketHistoryFetched, result);
});
