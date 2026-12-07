import { getPaymentTicketDistinctModel, getPaymentTicketsModel } from "./payment-ticket.model.js";
import type {
  GetPaymentTicketsBody,
  PaymentTicketFilterOptions,
  PaymentTicketFilters,
  PaymentTicketList,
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
