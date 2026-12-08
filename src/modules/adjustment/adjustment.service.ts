import { isErrorResult } from "../../types/common.js";
import {
  getAdjustmentDistinctModel,
  getAdjustmentListModel,
  getAttachmentsModel,
  getBankAccountDetailsModel,
  getCountryDetailsModel,
  getHistoryModel,
  getTicketDetailsModel,
} from "./adjustment.model.js";
import type {
  AdjustmentFilterOptions,
  AdjustmentFilters,
  AdjustmentList,
  CountryDetailsPage,
  GetAdjustmentListBody,
  GetBankAccountDetailsResult,
  GetCountryDetailsBody,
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

/** One page of the "Country Details" table: { countryDetails, pagination }. Unknown ticket → empty list. */
export const getCountryDetailsService = async (
  input: GetCountryDetailsBody,
): Promise<CountryDetailsPage> => {
  const { rows, totalItems } = await getCountryDetailsModel(input);

  return {
    countryDetails: rows,
    pagination: {
      page: input.page,
      pageSize: input.pageSize,
      totalItems,
      totalPages: Math.ceil(totalItems / input.pageSize),
    },
  };
};

/** Farmer bank account of one adjustment: { bankAccountDetails }. NOT_FOUND if the ticket doesn't exist. */
export const getBankAccountDetailsService = async (
  ticketId: string,
): Promise<GetBankAccountDetailsResult> => getBankAccountDetailsModel(ticketId);

/** "View History" of one adjustment: { history }, newest first. */
export const getHistoryService = async (ticketId: string): Promise<HistoryResponse> => ({
  history: await getHistoryModel(ticketId),
});

/** Landing table: { tickets, pagination }. */
export const getAdjustmentListService = async ({
  page,
  pageSize,
  sort,
  ...filters
}: GetAdjustmentListBody): Promise<AdjustmentList> => {
  const { rows, total } = await getAdjustmentListModel(filters, sort, page, pageSize);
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

/** Filter panel dropdowns: { team, status, client, adjustmentConcept }, each narrowed by the other active filters. */
export const getAdjustmentFilterOptionsService = async (
  filters: AdjustmentFilters,
): Promise<AdjustmentFilterOptions> => {
  const [team, status, client, adjustmentConcept] = await Promise.all([
    getAdjustmentDistinctModel("team", filters),
    getAdjustmentDistinctModel("status", filters),
    getAdjustmentDistinctModel("client", filters),
    getAdjustmentDistinctModel("adjustmentConcept", filters),
  ]);

  return { team, status, client, adjustmentConcept };
};
