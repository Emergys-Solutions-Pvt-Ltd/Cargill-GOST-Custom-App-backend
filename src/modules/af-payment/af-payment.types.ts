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

/** One file of the "Attachment" section — tbl_gost_attachment rows whose col_parentid is the ticket. */
export interface AfPaymentAttachmentDetail {
  /** col_id */
  attachmentId: string;
  /** col_name (file name shown on the card) */
  fileName: string | null;
  /** col_s3relativepath — used to view/download */
  relativePath: string | null;
  /** col_contenttype, e.g. application/pdf */
  contentType: string | null;
  /** col_bodylength, in bytes */
  size: number | null;
  /** col_createddate */
  createdDate: Date | null;
}

/** API response, keyed by page section. */
export interface AfPaymentTicketPage {
  ticketDetails: AfPaymentTicketDetails;
  attachmentDetails: AfPaymentAttachmentDetail[];
}
export type GetAfPaymentTicketPageResult =
  AfPaymentTicketPage | ErrorResult<GetAfPaymentTicketDetailsError>;

/** POST /af-payment/get-stockpiling-details — one page of the Stockpiling Details table. Joi fills the defaults. */
export interface GetAfPaymentStockpilingDetailsBody {
  /** Salesforce record id (col_id) of the AF payment. */
  ticketId: string;
  page: number;
  pageSize: number;
}

export interface Pagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

/**
 * One row of the "Stockpiling Details" table — tbl_gost_stl_pago_af_line rows linked to the
 * AF payment (col_bmcrf_stl_pago_af__c). Comment = mapped DB column.
 */
export interface AfPaymentStockpilingRow {
  /** col_id of the line (row key) */
  lineId: string;
  /** col_bmcrf_acopio__c */
  stockpiling: string | null;
  /** col_bmcrf_nro_de_documento__c (varchar) */
  documentNumber: string | null;
  /** col_bmcrf_tipo_de_anticipo__c */
  typeOfAdvance: string | null;
  /** col_bmcrf_validacion_del_boleto__c */
  ticketValidation: string | null;
  /** col_bmcrf_accion__c */
  action: string | null;
  /** col_bmcrf_prioridad_de_pago__c */
  paymentPriority: string | null;
}

export interface AfPaymentStockpilingDetailsPage {
  stockpilingDetails: AfPaymentStockpilingRow[];
  pagination: Pagination;
}

/** POST /af-payment/get-bank-account-details */
export interface GetAfPaymentBankAccountDetailsBody {
  /** Salesforce record id (col_id) of the AF payment. */
  ticketId: string;
}

/**
 * Bank accounts of the AF payment — tbl_gost_stl_pago_af. Values are stored as text.
 * "Bank Account N" = col_bmcrf_bank_account_N__c, "Amount N" = col_bmcrf_cantidad_N__c,
 * "Payment Detail N" = col_bmcrf_payment_detail_N__c (N = 1..15).
 */
export interface AfPaymentBankAccountDetail {
  "Bank Account 1": string | null;
  "Amount 1": string | null;
  "Payment Detail 1": string | null;
  "Bank Account 2": string | null;
  "Amount 2": string | null;
  "Payment Detail 2": string | null;
  "Bank Account 3": string | null;
  "Amount 3": string | null;
  "Payment Detail 3": string | null;
  "Bank Account 4": string | null;
  "Amount 4": string | null;
  "Payment Detail 4": string | null;
  "Bank Account 5": string | null;
  "Amount 5": string | null;
  "Payment Detail 5": string | null;
  "Bank Account 6": string | null;
  "Amount 6": string | null;
  "Payment Detail 6": string | null;
  "Bank Account 7": string | null;
  "Amount 7": string | null;
  "Payment Detail 7": string | null;
  "Bank Account 8": string | null;
  "Amount 8": string | null;
  "Payment Detail 8": string | null;
  "Bank Account 9": string | null;
  "Amount 9": string | null;
  "Payment Detail 9": string | null;
  "Bank Account 10": string | null;
  "Amount 10": string | null;
  "Payment Detail 10": string | null;
  "Bank Account 11": string | null;
  "Amount 11": string | null;
  "Payment Detail 11": string | null;
  "Bank Account 12": string | null;
  "Amount 12": string | null;
  "Payment Detail 12": string | null;
  "Bank Account 13": string | null;
  "Amount 13": string | null;
  "Payment Detail 13": string | null;
  "Bank Account 14": string | null;
  "Amount 14": string | null;
  "Payment Detail 14": string | null;
  "Bank Account 15": string | null;
  "Amount 15": string | null;
  "Payment Detail 15": string | null;
}

export interface AfPaymentBankAccountDetailsResponse {
  bankAccountDetails: AfPaymentBankAccountDetail;
}
export type GetAfPaymentBankAccountDetailsResult =
  AfPaymentBankAccountDetailsResponse | ErrorResult<GetAfPaymentTicketDetailsError>;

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

// ─── Landing page ───────────────────────────────────────────────────────────────

/** Landing-table columns the UI may sort by (API names). */
export const AF_PAYMENT_SORTABLE_COLS = [
  "ticketNumber",
  "customer",
  "team",
  "assignedUser",
  "status",
  "createdDate",
] as const;

export type AfPaymentSortCol = (typeof AF_PAYMENT_SORTABLE_COLS)[number];

export interface AfPaymentSortItem {
  col: AfPaymentSortCol;
  dir: "asc" | "desc";
}

/** Filter panel + search box. Shared by get-data and get-filter-options; Joi fills the defaults. */
export interface AfPaymentFilters {
  /** Assigned Team — col_ownerid, any of */
  team: string[];
  /** Status — col_bmcrf_estado__c, any of */
  status: string[];
  /** Customer — col_bmcrf_farmer_name__c, any of */
  client: string[];
  /** col_bmcrf_createddate_clone__c >= this date (YYYY-MM-DD) */
  createdDateFrom?: string;
  /** col_bmcrf_createddate_clone__c <= this date (YYYY-MM-DD) */
  createdDateTo?: string;
  /** Search box: whole words; each must be a word of some landing-table column (col_pago_af_search_vector) */
  globalSearch?: string;
}

/** Filters that have a dropdown in the filter panel. */
export type AfPaymentOptionFilter = "team" | "status" | "client";

/** POST /af-payment/get-filter-options */
export type GetAfPaymentFilterOptionsBody = AfPaymentFilters;

/** POST /af-payment/get-data */
export interface GetAfPaymentListBody extends AfPaymentFilters {
  page: number;
  pageSize: number;
  sort: AfPaymentSortItem[];
}

/** One row of the landing table. Comment = mapped DB column. */
export interface AfPaymentListRow {
  /** col_id — record id, used to open the ticket */
  id: string;
  /** col_name */
  ticketNumber: string | null;
  /** col_bmcrf_farmer_name__c */
  customer: string | null;
  /** col_ownerid (Assigned Team) */
  team: string | null;
  /** col_bmcrf_assigned_user__c */
  assignedUser: string | null;
  /** col_bmcrf_estado__c */
  status: string | null;
  /** col_bmcrf_createddate_clone__c — a date, returned as "YYYY-MM-DD" */
  createdDate: string | null;
}

export interface AfPaymentListPagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface AfPaymentList {
  tickets: AfPaymentListRow[];
  pagination: AfPaymentListPagination;
}

/** Filter panel dropdown values. */
export type AfPaymentFilterOptions = Record<AfPaymentOptionFilter, string[]>;
