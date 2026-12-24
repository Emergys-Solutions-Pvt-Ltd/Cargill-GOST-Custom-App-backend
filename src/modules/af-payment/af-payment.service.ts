import { isErrorResult } from "../../types/common.js";
import {
  getAfPaymentAttachmentsModel,
  getAfPaymentBankAccountDetailsModel,
  getAfPaymentHistoryModel,
  getAfPaymentStockpilingDetailsModel,
  getAfPaymentTicketDetailsModel,
} from "./af-payment.model.js";
import type {
  AfPaymentHistoryResponse,
  AfPaymentStockpilingDetailsPage,
  GetAfPaymentBankAccountDetailsResult,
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
