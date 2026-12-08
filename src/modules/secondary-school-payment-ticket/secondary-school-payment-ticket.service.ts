import { getSecTicketDistinctModel, getSecTicketsModel } from "./secondary-school-payment-ticket.model.js";
import type {
  GetSecTicketsBody,
  SecTicketFilterOptions,
  SecTicketFilters,
  SecTicketList,
} from "./secondary-school-payment-ticket.types.js";

/** Landing table: { tickets, pagination }. */
export const getSecTicketsService = async ({
  page,
  pageSize,
  sort,
  ...filters
}: GetSecTicketsBody): Promise<SecTicketList> => {
  const { rows, total } = await getSecTicketsModel(filters, sort, page, pageSize);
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

/** Filter panel dropdowns: { team, status, beneficiary }, each narrowed by the other active filters. */
export const getSecTicketFilterOptionsService = async (
  filters: SecTicketFilters,
): Promise<SecTicketFilterOptions> => {
  const [team, status, beneficiary] = await Promise.all([
    getSecTicketDistinctModel("team", filters),
    getSecTicketDistinctModel("status", filters),
    getSecTicketDistinctModel("beneficiary", filters),
  ]);

  return { team, status, beneficiary };
};
