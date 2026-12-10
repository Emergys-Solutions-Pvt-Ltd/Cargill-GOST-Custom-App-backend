import { queryBillingHistory, queryTicketBillingDetails } from "./billing.model.js";
import type { BillingHistoryRow, BillingRow } from "./billing.types.js";

/** Returns all billing rows for a ticket (empty array if none). */
export const fetchTicketBillingDetails = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<BillingRow[]> => {
  const result = await queryTicketBillingDetails(ticketId);
  return result.rows;
};

/** Returns the billing history rows for a ticket, newest first (empty array if none). */
export const fetchBillingHistory = async ({
  ticketHistoryId,
}: {
  ticketHistoryId: string;
}): Promise<BillingHistoryRow[]> => {
  const result = await queryBillingHistory(ticketHistoryId);
  return result.rows;
};
