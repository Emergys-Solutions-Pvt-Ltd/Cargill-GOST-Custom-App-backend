import { isErrorResult } from "../../types/common.js";
import { getRtAttachmentsModel, getRtHistoryModel, getRtTicketDetailsModel } from "./rt.model.js";
import type {
  GetRtTicketDetailsError,
  GetRtTicketPageResult,
  RtHistoryResponse,
} from "./rt.types.js";

/**
 * RT ticket page sections: { ticketDetails, attachmentDetails }.
 * NOT_FOUND if the ticket doesn't exist.
 */
export const getRtTicketDetailsService = async (
  ticketId: string,
): Promise<GetRtTicketPageResult> => {
  const [ticketDetails, attachmentDetails] = await Promise.all([
    getRtTicketDetailsModel(ticketId),
    getRtAttachmentsModel(ticketId),
  ]);
  if (isErrorResult<GetRtTicketDetailsError>(ticketDetails)) return ticketDetails;

  return { ticketDetails, attachmentDetails };
};

/** "Show History" of one RT ticket: { history }, newest first. */
export const getRtHistoryService = async (ticketId: string): Promise<RtHistoryResponse> => ({
  history: await getRtHistoryModel(ticketId),
});
