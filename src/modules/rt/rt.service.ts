import { isErrorResult } from "../../types/common.js";
import {
  getRtAttachmentsModel,
  getRtDistinctModel,
  getRtHistoryModel,
  getRtListModel,
  getRtTicketDetailsModel,
} from "./rt.model.js";
import type {
  GetRtListBody,
  GetRtTicketDetailsError,
  GetRtTicketPageResult,
  RtFilterOptions,
  RtFilters,
  RtHistoryResponse,
  RtList,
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

/** Landing table: { tickets, pagination }. */
export const getRtListService = async ({
  page,
  pageSize,
  sort,
  ...filters
}: GetRtListBody): Promise<RtList> => {
  const { rows, total } = await getRtListModel(filters, sort, page, pageSize);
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
export const getRtFilterOptionsService = async (filters: RtFilters): Promise<RtFilterOptions> => {
  const [team, status, client] = await Promise.all([
    getRtDistinctModel("team", filters),
    getRtDistinctModel("status", filters),
    getRtDistinctModel("client", filters),
  ]);

  return { team, status, client };
};
