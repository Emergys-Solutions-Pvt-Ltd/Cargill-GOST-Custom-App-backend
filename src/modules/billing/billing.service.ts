import {
  getBillingDistinctModel,
  getBillingListModel,
  queryBillingHistory,
  queryTicketBillingDetails,
} from "./billing.model.js";
import type {
  BillingFilterOptions,
  BillingHistoryRow,
  BillingFilters,
  BillingList,
  BillingRow,
  GetBillingListBody,
} from "./billing.types.js";

/** Landing table: { tickets, pagination }. */
export const getBillingListService = async ({
  page,
  pageSize,
  sort,
  ...filters
}: GetBillingListBody): Promise<BillingList> => {
  const { rows, total } = await getBillingListModel(filters, sort, page, pageSize);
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
export const getBillingFilterOptionsService = async (
  filters: BillingFilters,
): Promise<BillingFilterOptions> => {
  const [team, status, client] = await Promise.all([
    getBillingDistinctModel("team", filters),
    getBillingDistinctModel("status", filters),
    getBillingDistinctModel("client", filters),
  ]);

  return { team, status, client };
};

/** Returns all billing rows for a ticket (empty array if none). */
export const fetchTicketBillingDetails = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<BillingRow[]> => {
  const result = await queryTicketBillingDetails(ticketId);
  return result.rows;
};

/** Returns the billing history rows for a ticket, newest first (empty array if none). */
export const fetchBillingHistory = async ({
  ticketHistoryId,
}: {
  ticketHistoryId: string;
}): Promise<BillingHistoryRow[]> => {
  const result = await queryBillingHistory(ticketHistoryId);
  return result.rows;
};
