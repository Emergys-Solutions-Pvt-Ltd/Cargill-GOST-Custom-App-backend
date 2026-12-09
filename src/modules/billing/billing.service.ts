import { getBillingDistinctModel, getBillingListModel } from "./billing.model.js";
import type {
  BillingFilterOptions,
  BillingFilters,
  BillingList,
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
