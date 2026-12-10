import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  fetchCountryDetails,
  fetchHistoryDetails,
  fetchPaymentTicketDetails,
  fetchPendingPaymentDetails,
  getPaymentTicketFilterOptionsService,
  getPaymentTicketsService,
} from "./payment-ticket.service.js";
import type {
  GetPaymentTicketFilterOptionsBody,
  GetPaymentTicketsBody,
  PaginatedTicketBody,
  PaymentTicketIdBody,
  PendingPaymentIdBody,
} from "./payment-ticket.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

/**
 * POST /payment-ticket/get-data — landing table.
 * Body: { page?, pageSize?, sort?, team?, status?, client?, createdDateFrom?, createdDateTo?, globalSearch? }
 * Returns: { tickets: [...], pagination }
 */
export const getPaymentTickets = handler<GetPaymentTicketsBody>(async (req, res) => {
  const result = await getPaymentTicketsService(req.body);

  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /payment-ticket/get-filter-options — filter panel dropdowns.
 * Body: same filters as get-data (no paging/sort).
 * Returns: { team: [...], status: [...], client: [...] }
 */
export const getPaymentTicketFilterOptions = handler<GetPaymentTicketFilterOptionsBody>(
  async (req, res) => {
    const result = await getPaymentTicketFilterOptionsService(req.body);

    return res.sendResponse(MESSAGES.filterOptionsFetched, result);
  },
);

// ═══ Ticket details page ═══════════════════════════════════════════════════════════

/**
 * POST /payment-ticket/get-details
 * Body: { ticketId }
 * Returns ticket details and attachments in one response.
 */
export const getPaymentTicketDetails = handler<PaymentTicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;

  const result = await fetchPaymentTicketDetails({ ticketId });
  if (!result) return res.sendResponse(MESSAGES.notFound);

  return res.sendResponse(MESSAGES.paymentTicketDetailsFetched, result);
});

/**
 * POST /payment-ticket/get-country-details
 * Body: { ticketId, page, pageSize } (page/pageSize defaults applied by Joi)
 * Returns a page of pending-payment (country) lines plus pagination metadata.
 */
export const getCountryDetails = handler<PaginatedTicketBody>(async (req, res) => {
  const { ticketId, page, pageSize } = req.body;

  const result = await fetchCountryDetails({ ticketId, page, pageSize });

  return res.sendResponse(MESSAGES.countryDetailsFetched, result);
});

/**
 * POST /payment-ticket/get-history-details
 * Body: { ticketId }
 * Returns the full ticket history (newest first).
 */
export const getHistoryDetails = handler<PaymentTicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;

  const historyDetails = await fetchHistoryDetails({ ticketId });

  return res.sendResponse(MESSAGES.historyDetailsFetched, historyDetails);
});

/**
 * POST /payment-ticket/get-pending-payment-details
 * Body: { ticketId } — the pending-payment line id (the "id" of a get-country-details row).
 * Returns the detail fields of one pending-payment line (clicked from country details).
 */
export const getPendingPaymentDetails = handler<PendingPaymentIdBody>(async (req, res) => {
  const { ticketId } = req.body;

  const result = await fetchPendingPaymentDetails({ ticketId });
  if (!result) return res.sendResponse(MESSAGES.notFound);

  return res.sendResponse(MESSAGES.pendingPaymentDetailsFetched, result);
});
