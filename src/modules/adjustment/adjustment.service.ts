import { isErrorResult } from "../../types/common.js";
import {
  getAttachmentsModel,
  getBankAccountDetailsModel,
  getHistoryModel,
  getTicketDetailsModel,
} from "./adjustment.model.js";
import type {
  GetBankAccountDetailsResult,
  GetTicketDetailsError,
  GetTicketPageResult,
  HistoryResponse,
} from "./adjustment.types.js";

/** Adjustment ticket page sections: { ticketDetails, attachmentDetails }. */
export const getTicketDetailsService = async (ticketId: string): Promise<GetTicketPageResult> => {
  const [ticketDetails, attachmentDetails] = await Promise.all([
    getTicketDetailsModel(ticketId),
    getAttachmentsModel(ticketId),
  ]);
  if (isErrorResult<GetTicketDetailsError>(ticketDetails)) return ticketDetails;

  return { ticketDetails, attachmentDetails };
};

/** Farmer bank account of one adjustment: { bankAccountDetails }. NOT_FOUND if the ticket doesn't exist. */
export const getBankAccountDetailsService = async (
  ticketId: string,
): Promise<GetBankAccountDetailsResult> => getBankAccountDetailsModel(ticketId);

/** "View History" of one adjustment: { history }, newest first. */
export const getHistoryService = async (ticketId: string): Promise<HistoryResponse> => ({
  history: await getHistoryModel(ticketId),
});
