import { getDailyActionDistinctModel, getDailyActionListModel } from "./daily-action-entry.model.js";
import type {
  DailyActionFilterOptions,
  DailyActionFilters,
  DailyActionList,
  GetDailyActionListBody,
} from "./daily-action-entry.types.js";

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
