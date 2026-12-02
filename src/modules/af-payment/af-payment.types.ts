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

/** Bank account of the AF payment — tbl_gost_stl_pago_af. Values are stored as text. */
export interface AfPaymentBankAccountDetail {
  /** col_bmcrf_bank_account_1__c */
  bankAccount: string | null;
  /** col_bmcrf_cantidad_1__c */
  quantity: string | null;
  /** col_bmcrf_payment_detail_1__c */
  paymentDetail: string | null;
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
