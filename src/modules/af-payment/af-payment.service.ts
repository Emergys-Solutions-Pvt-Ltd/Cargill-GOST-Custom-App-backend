import { isErrorResult } from "../../types/common.js";
import {
  getAfPaymentAttachmentsModel,
  getAfPaymentBankAccountDetailsModel,
  getAfPaymentDistinctModel,
  getAfPaymentHistoryModel,
  getAfPaymentListModel,
  getAfPaymentStockpilingDetailsModel,
  getAfPaymentTicketDetailsModel,
} from "./af-payment.model.js";
import type {
  AfPaymentFilterOptions,
  AfPaymentFilters,
  AfPaymentHistoryResponse,
  AfPaymentList,
  AfPaymentStockpilingDetailsPage,
  GetAfPaymentBankAccountDetailsResult,
  GetAfPaymentListBody,
  GetAfPaymentStockpilingDetailsBody,
  GetAfPaymentTicketDetailsError,
  GetAfPaymentTicketPageResult,
} from "./af-payment.types.js";

/**
 * AF payment ticket page sections: { ticketDetails, attachmentDetails }.
 * NOT_FOUND if the ticket doesn't exist.
 */
export const getAfPaymentTicketDetailsService = async (
  ticketId: string,
): Promise<GetAfPaymentTicketPageResult> => {
  const [ticketDetails, attachmentDetails] = await Promise.all([
    getAfPaymentTicketDetailsModel(ticketId),
    getAfPaymentAttachmentsModel(ticketId),
  ]);
  if (isErrorResult<GetAfPaymentTicketDetailsError>(ticketDetails)) return ticketDetails;

  return { ticketDetails, attachmentDetails };
};

/** One page of the "Stockpiling Details" table: { stockpilingDetails, pagination }. Unknown ticket → empty list. */
export const getAfPaymentStockpilingDetailsService = async (
  input: GetAfPaymentStockpilingDetailsBody,
): Promise<AfPaymentStockpilingDetailsPage> => {
  const { rows, totalItems } = await getAfPaymentStockpilingDetailsModel(input);

  return {
    stockpilingDetails: rows,
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / input.pageSize),
    },
  };
};

/** Bank account of one AF payment: { bankAccountDetails }. NOT_FOUND if the ticket doesn't exist. */
export const getAfPaymentBankAccountDetailsService = async (
  ticketId: string,
): Promise<GetAfPaymentBankAccountDetailsResult> => getAfPaymentBankAccountDetailsModel(ticketId);

/** "Show History" of one AF payment: { history }, newest first. */
export const getAfPaymentHistoryService = async (
  ticketId: string,
): Promise<AfPaymentHistoryResponse> => ({
  history: await getAfPaymentHistoryModel(ticketId),
});

/** Landing table: { tickets, pagination }. */
export const getAfPaymentListService = async ({
  page,
  pageSize,
  sort,
  ...filters
}: GetAfPaymentListBody): Promise<AfPaymentList> => {
  const { rows, total } = await getAfPaymentListModel(filters, sort, page, pageSize);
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
export const getAfPaymentFilterOptionsService = async (
  filters: AfPaymentFilters,
): Promise<AfPaymentFilterOptions> => {
  const [team, status, client] = await Promise.all([
    getAfPaymentDistinctModel("team", filters),
    getAfPaymentDistinctModel("status", filters),
    getAfPaymentDistinctModel("client", filters),
  ]);

  return { team, status, client };
};
