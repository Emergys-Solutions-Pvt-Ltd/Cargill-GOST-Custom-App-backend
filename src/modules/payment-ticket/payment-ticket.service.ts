import {
  countPendingPayments,
  getAttachmentsModel,
  getAttachmentViewLogsModel,
  getPaymentTicketDistinctModel,
  getPaymentTicketsModel,
  queryPaymentTicketDetails,
  queryPaymentTicketHistory,
  queryPendingPaymentDetails,
  queryPendingPayments,
} from "./payment-ticket.model.js";
import type { Pagination } from "../../types/common.js";
import type {
  AttachmentRow,
  AttachmentViewLogRow,
  CountryDetailsList,
  GetPaymentTicketsBody,
  PaginatedTicketBody,
  PaymentTicketAttachment,
  PaymentTicketDetails,
  PaymentTicketFilterOptions,
  PaymentTicketFilters,
  PaymentTicketHistoryRow,
  PaymentTicketList,
  PendingPaymentDetailRow,
} from "./payment-ticket.types.js";

/** Landing table: { tickets, pagination }. */
export const getPaymentTicketsService = async ({
  page,
  pageSize,
  sort,
  ...filters
}: GetPaymentTicketsBody): Promise<PaymentTicketList> => {
  const { rows, total } = await getPaymentTicketsModel(filters, sort, page, pageSize);
  const totalPages = Math.ceil(total / pageSize);

  return {
    tickets: rows,
    pagination: {
      total,
      page,
      pageSize,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

/** Filter panel dropdowns: { team, status, client }, each narrowed by the other active filters. */
export const getPaymentTicketFilterOptionsService = async (
  filters: PaymentTicketFilters,
): Promise<PaymentTicketFilterOptions> => {
  const [team, status, client] = await Promise.all([
    getPaymentTicketDistinctModel("team", filters),
    getPaymentTicketDistinctModel("status", filters),
    getPaymentTicketDistinctModel("client", filters),
  ]);

  return { team, status, client };
};

// ═══ Ticket details page ═══════════════════════════════════════════════════════════

/** Builds pagination metadata from a COUNT(*) result. */
const buildPagination = (
  totalRaw: string | undefined,
  page: number,
  pageSize: number,
): Pagination => {
  const total = parseInt(totalRaw ?? "0", 10);
  const totalPages = Math.ceil(total / pageSize);
  return {
    total,
    page,
    pageSize,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};

/** Adds each attachment's view logs as its previewList (empty array if never viewed). */
const addPreviewLists = (
  attachments: AttachmentRow[],
  viewLogs: AttachmentViewLogRow[],
): PaymentTicketAttachment[] =>
  attachments.map((attachment) => ({
    ...attachment,
    previewList: viewLogs
      .filter((log) => log.attachmentId === attachment.attachmentId)
      .map(({ userName, viewedAt }) => ({ userName, viewedAt })),
  }));

/**
 * Fetches the payment ticket header, its attachments and their view logs in parallel.
 * Returns null if the ticket does not exist.
 */
export const fetchPaymentTicketDetails = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<PaymentTicketDetails | null> => {
  const [ticketResult, attachments, viewLogs] = await Promise.all([
    queryPaymentTicketDetails(ticketId),
    getAttachmentsModel(ticketId),
    getAttachmentViewLogsModel(ticketId),
  ]);

  const ticketDetails = ticketResult.rows[0];
  if (!ticketDetails) return null;

  return {
    ticketDetails,
    attachments: addPreviewLists(attachments, viewLogs),
  };
};

/**
 * Fetches a page of pending-payment (country) lines linked to a payment ticket,
 * with pagination metadata. Returns an empty list when the ticket has no lines.
 */
export const fetchCountryDetails = async ({
  ticketId,
  page,
  pageSize,
}: PaginatedTicketBody): Promise<CountryDetailsList> => {
  const offset = (page - 1) * pageSize;

  const [dataResult, countResult] = await Promise.all([
    queryPendingPayments(ticketId, pageSize, offset),
    countPendingPayments(ticketId),
  ]);

  return {
    countryDetails: dataResult.rows,
    pagination: buildPagination(countResult.rows[0]?.total, page, pageSize),
  };
};

/**
 * Fetches all history entries (newest first) for a payment ticket.
 * Returns an empty array when there is no history.
 */
export const fetchHistoryDetails = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<PaymentTicketHistoryRow[]> => {
  const { rows } = await queryPaymentTicketHistory(ticketId);
  return rows;
};

/**
 * Fetches the detail fields of a single pending-payment line.
 * Returns null if the line does not exist.
 */
export const fetchPendingPaymentDetails = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<PendingPaymentDetailRow | null> => {
  const { rows } = await queryPendingPaymentDetails(ticketId);
  return rows[0] ?? null;
};
