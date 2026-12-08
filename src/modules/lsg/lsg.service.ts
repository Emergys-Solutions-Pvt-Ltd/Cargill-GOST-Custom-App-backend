import { getLsgDistinctModel, getLsgListModel } from "./lsg.model.js";
import type {
  LsgFilterOptions,
  LsgFilters,
  LsgList,
  GetLsgListBody,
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
