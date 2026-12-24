import { isErrorResult } from "../../types/common.js";
import { getRtAttachmentsModel, getRtTicketDetailsModel } from "./rt.model.js";
import type { GetRtTicketDetailsError, GetRtTicketPageResult } from "./rt.types.js";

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
