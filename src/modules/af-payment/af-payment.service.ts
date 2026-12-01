import { isErrorResult } from "../../types/common.js";
import { getAfPaymentHistoryModel, getAfPaymentTicketDetailsModel } from "./af-payment.model.js";
import type {
  AfPaymentHistoryResponse,
  GetAfPaymentTicketDetailsError,
  GetAfPaymentTicketPageResult,
} from "./af-payment.types.js";

/** AF payment ticket page sections: { ticketDetails }. NOT_FOUND if the ticket doesn't exist. */
export const getAfPaymentTicketDetailsService = async (
  ticketId: string,
): Promise<GetAfPaymentTicketPageResult> => {
  const ticketDetails = await getAfPaymentTicketDetailsModel(ticketId);
  if (isErrorResult<GetAfPaymentTicketDetailsError>(ticketDetails)) return ticketDetails;

  return { ticketDetails };
};

/** "Show History" of one AF payment: { history }, newest first. */
export const getAfPaymentHistoryService = async (
  ticketId: string,
): Promise<AfPaymentHistoryResponse> => ({
  history: await getAfPaymentHistoryModel(ticketId),
});
