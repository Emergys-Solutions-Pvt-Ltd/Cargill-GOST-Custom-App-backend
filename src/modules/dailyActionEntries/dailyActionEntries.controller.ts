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
} from "./dailyActionEntries.service.js";
import type { TicketIdBody, TicketListBody } from "./dailyActionEntries.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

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
