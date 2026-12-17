import type { ErrorResult } from "../../types/common.js";

// Adjustment app — table gost.tbl_gost_stl_request_adjustment_load (data team mapping).

/** POST /adjustment/get-ticket-details */
export interface GetTicketDetailsBody {
  /** Salesforce record id (col_id). */
  ticketId: string;
}

/** POST /adjustment/get-country-details — one page of the Country Details table. Joi fills the defaults. */
export interface GetCountryDetailsBody {
  /** Salesforce record id (col_id) of the adjustment. */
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
 * One row of the "Country Details" table — tbl_gost_stl_pending_payment rows linked to the
 * adjustment (col_stl_request_adjustment_load__c). Comment = mapped DB column.
 */
export interface CountryDetailRow {
  /** col_bmcrf_elevador__c */
  countryStation: string | null;
  /** col_bmcrf_nro_doc__c */
  documentNumber: number | null;
  /** col_bmcrf_cuit__c (bigint → string, to keep all digits) */
  taxId: string | null;
  /** col_bmcrf_doc_type__c */
  documentType: string | null;
  /** col_bmcrf_detail__c */
  detail: string | null;
  /** col_bmcrf_balance_doc__c */
  balanceDocument: number | null;
  /** col_bmcrf_product__c */
  product: string | null;
  /** col_bmcrf_payment_action__c */
  paymentAction: string | null;
  /** col_bmcrf_state__c */
  status: string | null;
  /** col_bmcrf_checkbox_test1__c */
  excuseInterest: boolean | null;
  /** col_bmcrf_checkbox_test2__c */
  readjustment: boolean | null;
  /** col_bmcrf_doc_date__c */
  documentDate: string | null;
  /** col_bmcrf_maturity_doc__c */
  maturityDate: string | null;
  /** col_bmcrf_days_delay__c */
  daysDelay: number | null;
}

export interface CountryDetailsPage {
  countryDetails: CountryDetailRow[];
  pagination: Pagination;
}

/**
 * "Ticket Details" card, in the data team's mapping order. Comment = mapped DB column.
 * "Not mapped yet" fields are always null for now.
 * Show History (history table) and Client Bank Accounts are links on the page, served by their own APIs.
 */
export interface AdjustmentTicketDetails {
  ticketId: string;
  /** col_name */
  ticketNumber: string | null;
  /** col_stl_cliente_name__c */
  client: string | null;
  /** col_stl_cliente__c */
  abNumber: string | null;
  /** col_stl_corredor__c */
  broker: string | null;
  /** col_stl_acopio__c */
  collection: string | null;
  /** col_stl_documento_asociado__c */
  relatedDocument: string | null;
  /** col_stl_instrumento_de_ajuste__c */
  adjustmentInstrument: string | null;
  /** col_stl_numero_de_documento_asociado__c (double precision) */
  relatedDocumentNumber: number | null;
  /** col_stl_moneda__c */
  currency: string | null;
  /** col_stl_tarifa__c (tarifa = rate) */
  rate: number | null;
  /** col_stl_total__c (text in the new DDL; read as text so it is always a string) */
  total: string | null;
  /** col_stl_motivo_del_ajuste__c */
  adjustmentReason: string | null;
  /** col_stl_observaciones__c */
  observations: string | null;
  /** col_stl_payments_reviews__c */
  paymentReviews: string | null;
  /** col_stl_n_de_ajuste__c */
  adjustmentNumber: string | null;
  /** col_stl_bu_nombre__c */
  requestedBuUser: string | null;
  /** col_stl_revisi_n_de_pag__c */
  lastPaymentUser: string | null;
  /** col_stl_team_field__c */
  assignedEquipment: string | null;
  /** col_stl_usuarion_asignado__c */
  assignedUser: string | null;
  /** col_createddate */
  creationDate: Date | null;
  /** col_stl_producto__c */
  product: string | null;
  /** col_stl_concepto_de_ajuste__c */
  adjustmentConcept: string | null;
  /** col_stl_acopiador_productor__c */
  collectorProducer: string | null;
  /** col_stl_cosecha__c */
  harvest: string | null;
  /** col_stl_comercial_solicitante__c */
  requestingSalesRepresentative: string | null;
  /** col_stl_toneladas_ajustadas__c */
  adjustedTons: number | null;
  /** col_stl_accion_de_liquidacion_pago__c */
  settlementPaymentAction: string | null;
  /** col_stl_status__c */
  status: string | null;
  /** col_stl_certification_feedback__c */
  certificationComment: string | null;
  /** col_stl_payment_control_comments__c */
  paymentControlComments: string | null;
  /** col_stl_certificaci_n_modif__c */
  lastCertificationUser: string | null;
  /** col_stl_control_de_pagos__c */
  lastPaymentControlUser: string | null;
}

export type GetTicketDetailsError = "NOT_FOUND";
/** Model result: the "Ticket Details" card of one ticket. */
export type GetTicketDetailsResult = AdjustmentTicketDetails | ErrorResult<GetTicketDetailsError>;

/** POST /adjustment/get-bank-account-details */
export interface GetBankAccountDetailsBody {
  /** Salesforce record id (col_id) of the adjustment. */
  ticketId: string;
}

/**
 * Farmer bank accounts of the adjustment ("View Account Details") —
 * tbl_gost_stl_request_adjustment_load. Values are stored as text.
 * "Bank Account N" = col_bmcrf_bank_account_N__c, "Amount N" = col_bmcrf_cantidad_N__c,
 * "Payment Detail N" = col_bmcrf_payment_detail_N__c (N = 1..15).
 */
export interface BankAccountDetail {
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

export interface BankAccountDetailsResponse {
  bankAccountDetails: BankAccountDetail;
}
export type GetBankAccountDetailsResult =
  BankAccountDetailsResponse | ErrorResult<GetTicketDetailsError>;

/** POST /adjustment/get-history */
export interface GetHistoryBody {
  /** Salesforce record id (col_id) of the adjustment. */
  ticketId: string;
}

/** One entry of "View History" — tbl_gost_bmcrf_stl_request_adjustment_load__history. */
export interface HistoryEntry {
  /** col_createddate */
  createdDate: Date | null;
  /** col_createdbyname */
  createdByName: string | null;
  /** col_action */
  action: string | null;
}

export interface HistoryResponse {
  history: HistoryEntry[];
}

/** One file of the "Attachment" section — tbl_gost_attachment rows whose col_parentid is the ticket. */
export interface AttachmentDetail {
  /** col_id */
  attachmentId: string;
  /** col_name (file name shown on the card) */
  fileName: string | null;
  /** col_s3relativepath — "Attach File" in the mapping; used to view/download */
  relativePath: string | null;
  /** col_contenttype, e.g. application/pdf */
  contentType: string | null;
  /** col_bodylength, in bytes */
  size: number | null;
  /** col_createddate */
  createdDate: Date | null;
}

/** API response, keyed by page section. Paginated sections (Country Details) have their own APIs. */
export interface AdjustmentTicketPage {
  ticketDetails: AdjustmentTicketDetails;
  attachmentDetails: AttachmentDetail[];
}
export type GetTicketPageResult = AdjustmentTicketPage | ErrorResult<GetTicketDetailsError>;

// ─── Landing page ───────────────────────────────────────────────────────────────

/** Landing-table columns the UI may sort by (API names). */
export const ADJUSTMENT_SORTABLE_COLS = [
  "ticketNumber",
  "customer",
  "stockpiling",
  "action",
  "adjustmentConcept",
  "team",
  "assignedUser",
  "status",
  "createdDate",
] as const;

export type AdjustmentSortCol = (typeof ADJUSTMENT_SORTABLE_COLS)[number];

export interface AdjustmentSortItem {
  col: AdjustmentSortCol;
  dir: "asc" | "desc";
}

/** Filter panel + search box. Shared by get-data and get-filter-options; Joi fills the defaults. */
export interface AdjustmentFilters {
  /** Assigned Team — col_stl_team_field__c, any of */
  team: string[];
  /** Status — col_stl_status__c, any of */
  status: string[];
  /** Customer — col_stl_cliente__c, any of */
  client: string[];
  /** Adjustment Concept — col_stl_instrumento_de_ajuste__c, any of */
  adjustmentConcept: string[];
  /** col_createddate on or after this date (YYYY-MM-DD) */
  createdDateFrom?: string;
  /** col_createddate on or before this date, whole day included (YYYY-MM-DD) */
  createdDateTo?: string;
  /** Search box: whole words; each must be a word of some landing-table column (col_request_adjustment_load_search_vector) */
  globalSearch?: string;
}

/** Filters that have a dropdown in the filter panel. */
export type AdjustmentOptionFilter = "team" | "status" | "client" | "adjustmentConcept";

/** POST /adjustment/get-filter-options */
export type GetAdjustmentFilterOptionsBody = AdjustmentFilters;

/** POST /adjustment/get-data */
export interface GetAdjustmentListBody extends AdjustmentFilters {
  page: number;
  pageSize: number;
  sort: AdjustmentSortItem[];
}

/** One row of the landing table. Comment = mapped DB column. */
export interface AdjustmentListRow {
  /** col_id — record id, used to open the ticket */
  id: string;
  /** col_name */
  ticketNumber: string | null;
  /** col_stl_cliente_name__c */
  customer: string | null;
  /** col_stl_acopio__c (Collection / Stockpiling) */
  stockpiling: string | null;
  /** col_stl_accion_de_liquidacion_pago__c */
  action: string | null;
  /** col_stl_concepto_de_ajuste__c */
  adjustmentConcept: string | null;
  /** col_stl_team_field__c (Assigned Team) */
  team: string | null;
  /** col_stl_usuarion_asignado__c */
  assignedUser: string | null;
  /** col_stl_status__c */
  status: string | null;
  /** col_createddate — timestamp */
  createdDate: Date | null;
}

export interface AdjustmentListPagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface AdjustmentList {
  tickets: AdjustmentListRow[];
  pagination: AdjustmentListPagination;
}

/** Filter panel dropdown values. */
export type AdjustmentFilterOptions = Record<AdjustmentOptionFilter, string[]>;
