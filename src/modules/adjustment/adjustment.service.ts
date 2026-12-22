import { isErrorResult } from "../../types/common.js";
import {
  getAttachmentsModel,
  getBankAccountDetailsModel,
  getCountryDetailsModel,
  getHistoryModel,
  getTicketDetailsModel,
} from "./adjustment.model.js";
import type {
  CountryDetailsPage,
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
