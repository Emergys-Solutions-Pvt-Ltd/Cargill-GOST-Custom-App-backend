import {
  countLsgStockpilling,
  getLsgDistinctModel,
  getLsgListModel,
  queryLsgDetail,
  queryLsgFarmerBankAccounts,
  queryLsgHistory,
  queryLsgStockpilling,
} from "./lsg.model.js";
import type {
  GetLsgListBody,
  LsgDetailParams,
  LsgFarmerBankAccountsParams,
  LsgFarmerBankAccountsRow,
  LsgFilterOptions,
  LsgFilters,
  LsgHistoryParams,
  LsgHistoryRow,
  LsgList,
  LsgRow,
  LsgStockpillingList,
  LsgStockpillingParams,
} from "./lsg.types.js";

/** Landing table: { tickets, pagination }. */
export const getLsgListService = async ({
  page,
  pageSize,
  sort,
  ...filters
}: GetLsgListBody): Promise<LsgList> => {
  const { rows, total } = await getLsgListModel(filters, sort, page, pageSize);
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
export const getLsgFilterOptionsService = async (
  filters: LsgFilters,
): Promise<LsgFilterOptions> => {
  const [team, status, client] = await Promise.all([
    getLsgDistinctModel("team", filters),
    getLsgDistinctModel("status", filters),
    getLsgDistinctModel("client", filters),
  ]);

  return { team, status, client };
};

/**
 * Returns the LSGs for a daily action ticket (LSGs whose client is the ticket's farmer),
 * or the LSG matching an LSG id/name. Empty array if none.
 */
export const fetchLsgDetail = async ({ ticketId }: LsgDetailParams): Promise<LsgRow[]> => {
  const result = await queryLsgDetail(ticketId);
  return result.rows;
};

/** Returns the history entries for one LSG record (empty array if none). */
export const fetchLsgHistory = async ({ ticketId }: LsgHistoryParams): Promise<LsgHistoryRow[]> => {
  const result = await queryLsgHistory(ticketId);
  return result.rows;
};

/** Returns one page of stockpilling lines for an LSG, with pagination metadata. */
export const fetchLsgStockpilling = async ({
  ticketId,
  page,
  pageSize,
}: LsgStockpillingParams): Promise<LsgStockpillingList> => {
  const offset = (page - 1) * pageSize;
  const [dataResult, countResult] = await Promise.all([
    queryLsgStockpilling(ticketId, pageSize, offset),
    countLsgStockpilling(ticketId),
  ]);

  const total = parseInt(countResult.rows[0]?.total ?? "0", 10);
  const totalPages = Math.ceil(total / pageSize);

  return {
    stockpilling: dataResult.rows,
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

/** Returns the bank account details from the LSG of a farmer (LSG client), or null if none exists. */
export const fetchLsgFarmerBankAccounts = async ({
  FarmerId,
}: LsgFarmerBankAccountsParams): Promise<LsgFarmerBankAccountsRow | null> => {
  const result = await queryLsgFarmerBankAccounts(FarmerId);
  return result.rows[0] ?? null;
};
