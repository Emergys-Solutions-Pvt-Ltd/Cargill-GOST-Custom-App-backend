import {
  countLsgStockpiling,
  getAttachmentsModel,
  getLsgDistinctModel,
  getLsgListModel,
  queryLsgDetail,
  queryLsgFarmerBankAccounts,
  queryLsgHistory,
  queryLsgStockpiling,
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
  LsgStockpilingList,
  LsgStockpilingParams,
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
 * Returns the LSG whose col_id is ticketId with its attachments, as a one-item array
 * (empty array if none). Both queries run in parallel.
 */
export const fetchLsgDetail = async ({ ticketId }: LsgDetailParams): Promise<LsgRow[]> => {
  const [lsgResult, attachments] = await Promise.all([
    queryLsgDetail(ticketId),
    getAttachmentsModel(ticketId),
  ]);

  return lsgResult.rows.map((row) => ({ ...row, attachments }));
};

/** Returns the history entries for one LSG record (empty array if none). */
export const fetchLsgHistory = async ({ ticketId }: LsgHistoryParams): Promise<LsgHistoryRow[]> => {
  const result = await queryLsgHistory(ticketId);
  return result.rows;
};

/** Returns one page of stockpiling lines for an LSG, with pagination metadata. */
export const fetchLsgStockpiling = async ({
  ticketId,
  page,
  pageSize,
}: LsgStockpilingParams): Promise<LsgStockpilingList> => {
  const offset = (page - 1) * pageSize;
  const [dataResult, countResult] = await Promise.all([
    queryLsgStockpiling(ticketId, pageSize, offset),
    countLsgStockpiling(ticketId),
  ]);

  const total = parseInt(countResult.rows[0]?.total ?? "0", 10);
  const totalPages = Math.ceil(total / pageSize);

  return {
    stockpiling: dataResult.rows,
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

/** Returns the farmer bank account details of an LSG, or null if the LSG does not exist. */
export const fetchLsgFarmerBankAccounts = async ({
  FarmerId,
}: LsgFarmerBankAccountsParams): Promise<LsgFarmerBankAccountsRow | null> => {
  const result = await queryLsgFarmerBankAccounts(FarmerId);
  return result.rows[0] ?? null;
};
