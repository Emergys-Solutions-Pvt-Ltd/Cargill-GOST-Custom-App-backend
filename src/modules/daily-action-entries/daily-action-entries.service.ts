import type { QueryResult } from "pg";
import {
  countAuthorizationSalesOutstanding,
  countBalanceProducer,
  countBillPendingFreights,
  countServicesPendingBills,
  countUnsoldStocks,
  getDailyActionDistinctModel,
  getDailyActionListModel,
  queryAttachments,
  queryAuthorizationSalesOutstanding,
  queryBalanceProducer,
  queryBillPendingFreights,
  queryHistory,
  queryServicesPendingBills,
  queryTicketDetails,
  queryTicketExists,
  queryUnsoldStocks,
} from "./daily-action-entries.model.js";
import type {
  AuthorizationSalesOutstandingList,
  BalanceProducerList,
  BillPendingFreightsList,
  CountRow,
  DailyActionFilterOptions,
  DailyActionFilters,
  DailyActionList,
  GetDailyActionListBody,
  Pagination,
  ServicesPendingBillsList,
  TicketAttachments,
  TicketDetails,
  TicketHistory,
  TicketListBody,
  UnsoldStocksList,
} from "./daily-action-entries.types.js";

// ─── Landing page ────────────────────────────────────────────────────────────

/** Landing table: { tickets, pagination }. */
export const getDailyActionListService = async ({
  page,
  pageSize,
  sort,
  ...filters
}: GetDailyActionListBody): Promise<DailyActionList> => {
  const { rows, total } = await getDailyActionListModel(filters, sort, page, pageSize);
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

/** Filter panel dropdowns: { team, status, subsidiary }, each narrowed by the other active filters. */
export const getDailyActionFilterOptionsService = async (
  filters: DailyActionFilters,
): Promise<DailyActionFilterOptions> => {
  const [team, status, subsidiary] = await Promise.all([
    getDailyActionDistinctModel("team", filters),
    getDailyActionDistinctModel("status", filters),
    getDailyActionDistinctModel("subsidiary", filters),
  ]);

  return { team, status, subsidiary };
};

// ─── Ticket details ──────────────────────────────────────────────────────────

/** Builds the pagination block. */
const buildPagination = (
  countResult: QueryResult<CountRow>,
  page: number,
  pageSize: number,
): Pagination => {
  const total = parseInt(countResult.rows[0]?.total ?? "0", 10);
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

const ticketExists = async (ticketId: string): Promise<boolean> =>
  ((await queryTicketExists(ticketId)).rowCount ?? 0) > 0;

/** Fetches the ticket header and its attachments in parallel. Returns null if not found. */
export const fetchTicketDetails = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<TicketDetails | null> => {
  const [ticketResult, attachmentsResult] = await Promise.all([
    queryTicketDetails(ticketId),
    queryAttachments(ticketId),
  ]);

  const ticket = ticketResult.rows[0];
  if (!ticket) return null;

  return { ticket, attachments: attachmentsResult.rows };
};

/** Fetches the attachments of the ticket. Returns null if the ticket is not found. */
export const fetchAttachments = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<TicketAttachments | null> => {
  const [exists, attachmentsResult] = await Promise.all([
    ticketExists(ticketId),
    queryAttachments(ticketId),
  ]);
  if (!exists) return null;

  return { attachments: attachmentsResult.rows };
};

/** Fetches the ticket's history, newest first. Returns null if the ticket is not found. */
export const fetchHistory = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<TicketHistory | null> => {
  const [exists, historyResult] = await Promise.all([
    ticketExists(ticketId),
    queryHistory(ticketId),
  ]);
  if (!exists) return null;

  return { history: historyResult.rows };
};

// ---------------------------------------------------------------------------
// Drill-down sections (paginated). Each returns null if the ticket is not found.
// ---------------------------------------------------------------------------

export const fetchAuthorizationSalesOutstanding = async ({
  ticketId,
  page,
  pageSize,
}: TicketListBody): Promise<AuthorizationSalesOutstandingList | null> => {
  const offset = (page - 1) * pageSize;
  const [exists, dataResult, countResult] = await Promise.all([
    ticketExists(ticketId),
    queryAuthorizationSalesOutstanding(ticketId, pageSize, offset),
    countAuthorizationSalesOutstanding(ticketId),
  ]);
  if (!exists) return null;

  return {
    authorizationSalesOutstanding: dataResult.rows,
    pagination: buildPagination(countResult, page, pageSize),
  };
};

export const fetchBalanceProducer = async ({
  ticketId,
  page,
  pageSize,
}: TicketListBody): Promise<BalanceProducerList | null> => {
  const offset = (page - 1) * pageSize;
  const [exists, dataResult, countResult] = await Promise.all([
    ticketExists(ticketId),
    queryBalanceProducer(ticketId, pageSize, offset),
    countBalanceProducer(ticketId),
  ]);
  if (!exists) return null;

  return {
    balanceProducer: dataResult.rows,
    pagination: buildPagination(countResult, page, pageSize),
  };
};

export const fetchServicesPendingBills = async ({
  ticketId,
  page,
  pageSize,
}: TicketListBody): Promise<ServicesPendingBillsList | null> => {
  const offset = (page - 1) * pageSize;
  const [exists, dataResult, countResult] = await Promise.all([
    ticketExists(ticketId),
    queryServicesPendingBills(ticketId, pageSize, offset),
    countServicesPendingBills(ticketId),
  ]);
  if (!exists) return null;

  return {
    servicesPendingBills: dataResult.rows,
    pagination: buildPagination(countResult, page, pageSize),
  };
};

export const fetchBillPendingFreights = async ({
  ticketId,
  page,
  pageSize,
}: TicketListBody): Promise<BillPendingFreightsList | null> => {
  const offset = (page - 1) * pageSize;
  const [exists, dataResult, countResult] = await Promise.all([
    ticketExists(ticketId),
    queryBillPendingFreights(ticketId, pageSize, offset),
    countBillPendingFreights(ticketId),
  ]);
  if (!exists) return null;

  return {
    billPendingFreights: dataResult.rows,
    pagination: buildPagination(countResult, page, pageSize),
  };
};

export const fetchUnsoldStocks = async ({
  ticketId,
  page,
  pageSize,
}: TicketListBody): Promise<UnsoldStocksList | null> => {
  const offset = (page - 1) * pageSize;
  const [exists, dataResult, countResult] = await Promise.all([
    ticketExists(ticketId),
    queryUnsoldStocks(ticketId, pageSize, offset),
    countUnsoldStocks(ticketId),
  ]);
  if (!exists) return null;

  return {
    unsoldStocks: dataResult.rows,
    pagination: buildPagination(countResult, page, pageSize),
  };
};
