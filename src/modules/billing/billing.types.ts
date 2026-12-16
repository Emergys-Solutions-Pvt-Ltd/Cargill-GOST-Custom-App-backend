// Billing app — table gost.tbl_gost_stl_facturacion (data team mapping).

// ─── Details / history (POST /billing/get-billing-details, /billing/get-billing-history) ───

export interface TicketBillingParams {
  ticketId: string;
}
export interface billingHistoryParams {
  ticketHistoryId: string;
}
/**
 * One billing row for a ticket.
 * TODO: replace with explicit fields once the billing columns are finalised.
 */
export type BillingRow = Record<string, unknown>;

/**
 * One field-change history row for a billing record.
 * TODO: replace with explicit fields once the billing history columns are finalised.
 */
export type BillingHistoryRow = Record<string, unknown>;
