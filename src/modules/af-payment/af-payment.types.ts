import type { ErrorResult } from "../../types/common.js";

// AF Payment app — table gost.tbl_gost_stl_pago_af (data team mapping).

/** POST /af-payment/get-ticket-details */
export interface GetAfPaymentTicketDetailsBody {
  /** Salesforce record id (col_id). */
  ticketId: string;
}

/**
 * "Ticket Details" card, in the data team's mapping order. Comment = mapped DB column.
 * "Not mapped yet" fields are always null for now. Show History is served by /af-payment/get-history.
 */
export interface AfPaymentTicketDetails {
  ticketId: string;
  /** col_name */
  ticketNumber: string | null;
  /** col_ownerid */
  assignedEquipment: string | null;
  /** col_bmcrf_cliente__c */
  client: string | null;
  /** col_bmcrf_bu_name__c */
  buName: string | null;
  /** col_bmcrf_cliente__c (same column as client, per the mapping) */
  abNumber: string | null;
  /** col_bmcrf_createddate_clone__c — a date, returned as "YYYY-MM-DD" */
  creationDate: string | null;
  /** col_bmcrf_bu_country_station__c */
  countryStation: string | null;
  /** Not mapped yet */
  customerBankAccounts: string | null;
  /** col_bmcrf_assigned_user__c */
  assignedUser: string | null;
  /** col_bmcrf_estado__c */
  status: string | null;
  /** col_bmcrf_bu_observation__c */
  buObservation: string | null;
  /** col_bmcrf_payment_observation__c */
  paymentObservation: string | null;
  /** col_bmcrf_control_observation__c (mapping says col_bmcrf_payment_control_observation__c, which doesn't exist) */
  paymentControlObservation: string | null;
}

export type GetAfPaymentTicketDetailsError = "NOT_FOUND";
/** Model result: the "Ticket Details" card of one ticket. */
export type GetAfPaymentTicketDetailsResult =
  AfPaymentTicketDetails | ErrorResult<GetAfPaymentTicketDetailsError>;

/** API response, keyed by page section. */
export interface AfPaymentTicketPage {
  ticketDetails: AfPaymentTicketDetails;
}
export type GetAfPaymentTicketPageResult =
  AfPaymentTicketPage | ErrorResult<GetAfPaymentTicketDetailsError>;

/** POST /af-payment/get-history */
export interface GetAfPaymentHistoryBody {
  /** Salesforce record id (col_id) of the AF payment. */
  ticketId: string;
}

/** One entry of "Show History" — tbl_gost_bmcrf_stl_pago_af__history. */
export interface AfPaymentHistoryEntry {
  /** col_createddate */
  createdDate: Date | null;
  /** col_createdbyname */
  createdByName: string | null;
  /** col_action */
  action: string | null;
}

export interface AfPaymentHistoryResponse {
  history: AfPaymentHistoryEntry[];
}
