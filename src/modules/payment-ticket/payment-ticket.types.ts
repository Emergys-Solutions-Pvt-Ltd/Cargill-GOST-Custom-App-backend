import type { Pagination } from "../../types/common.js";

// Payment Ticket Pending app — table gost.tbl_gost_stl_payment_ticket (data team mapping).

/** Landing-table columns the UI may sort by (API names). */
export const PAYMENT_TICKET_SORTABLE_COLS = [
  "ticketNumber",
  "client",
  "countryStation",
  "paymentPriority",
  "team",
  "assignedUser",
  "status",
  "createdDate",
] as const;

export type PaymentTicketSortCol = (typeof PAYMENT_TICKET_SORTABLE_COLS)[number];

export interface PaymentTicketSortItem {
  col: PaymentTicketSortCol;
  dir: "asc" | "desc";
}

/** Filter panel + search box. Shared by get-data and get-filter-options; Joi fills the defaults. */
export interface PaymentTicketFilters {
  /** col_bmcrf_team__c — any of */
  team: string[];
  /** col_bmcrf_status__c — any of */
  status: string[];
  /** col_bmcrf_client_name__c — any of */
  client: string[];
  /** col_bmcrf_createddateclone__c >= this date (YYYY-MM-DD) */
  createdDateFrom?: string;
  /** col_bmcrf_createddateclone__c <= this date (YYYY-MM-DD) */
  createdDateTo?: string;
  /** Search box: whole words; each must be a word of some landing-table column (col_payment_ticket_search_vector) */
  globalSearch?: string;
}

/** Filters that have a dropdown in the filter panel. */
export type PaymentTicketOptionFilter = "team" | "status" | "client";

/** POST /payment-ticket/get-filter-options */
export type GetPaymentTicketFilterOptionsBody = PaymentTicketFilters;

/** POST /payment-ticket/get-data */
export interface GetPaymentTicketsBody extends PaymentTicketFilters {
  page: number;
  pageSize: number;
  sort: PaymentTicketSortItem[];
}

/** One row of the landing table. Comment = mapped DB column. (Named ListRow: PaymentTicketRow is the details header.) */
export interface PaymentTicketListRow {
  /** col_id — record id, used to open the ticket */
  id: string;
  /** col_bmcrf_ticket_number__c */
  ticketNumber: string | null;
  /** col_bmcrf_client_name__c */
  client: string | null;
  /** col_bmcrf_bu_country_station__c */
  countryStation: string | null;
  /** col_bmcrf_payment_priority__c */
  paymentPriority: string | null;
  /** col_bmcrf_team__c */
  team: string | null;
  /** col_bmcrf_assigned_user__c */
  assignedUser: string | null;
  /** col_bmcrf_status__c */
  status: string | null;
  /** col_bmcrf_createddateclone__c — a date, returned as "YYYY-MM-DD" */
  createdDate: string | null;
}

export interface PaymentTicketPagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface PaymentTicketList {
  tickets: PaymentTicketListRow[];
  pagination: PaymentTicketPagination;
}

/** Filter panel dropdown values. */
export type PaymentTicketFilterOptions = Record<PaymentTicketOptionFilter, string[]>;

// ═══ Ticket details page (get-details, get-country-details, get-pending-payment-details, get-history-details) ═══

// ─── Request bodies (shapes guaranteed by payment-ticket.schema.ts) ────────────

export interface PaymentTicketIdBody {
  /** Salesforce record id of the payment ticket (tbl_gost_stl_payment_ticket.col_id). */
  ticketId: string;
}

export interface PaginatedTicketBody extends PaymentTicketIdBody {
  /** 1-based page number (Joi default 1). */
  page: number;
  /** Rows per page, 1–100 (Joi default 10). */
  pageSize: number;
}

export interface PendingPaymentIdBody {
  /** Pending-payment line id (tbl_gost_stl_pending_payment.col_id): the "id" of a get-country-details row. */
  ticketId: string;
}

// ─── DB rows ───────────────────────────────────────────────────────────────────

/** Header row from tbl_gost_stl_payment_ticket. */
export interface PaymentTicketRow {
  id: string;
  "Ticket Number": string | null;
  "Team": string | null;
  "Client": string | null;
  "Status": string | null;
  "Created Date": string | null; // YYYY-MM-DD
  "Payment Priority": string | null;
  "Assigned User": string | null;
  "BU Observation": string | null;
  "Settlement Observation": string | null;
  "Control Observation": string | null;
  "Payment Observation": string | null;
  "Payment Control Observation": string | null;
  "Approval Type": string | null;
  "Approver's Comments": string | null;
  "Approval Submitted On": string | null;
  "Remedyforce Ticket Number": string | null;
  "Requested BU User": string | null;
  "Last Settlement User": string | null;
  "Last Control User": string | null;
  "Last Payment User": string | null;
  "Last Payment Control User": string | null;
}

/** Line row from tbl_gost_stl_pending_payment. */
export interface PendingPaymentRow {
  id: string;
  "Country Station": string | null;
  "Nro Doc": number | null;
  "Client": string | null;
  "CUIT": string | null;
  "Doc Type": string | null;
  "Detail": string | null;
  "Balance Doc": number | null;
  "Product": string | null;
  "Payment Action": string | null;
  "State": string | null;
  "Excuse interest": boolean | null;
  "Readjustment": boolean | null;
  "Doc Date": string | null;
  "Maturity Doc": string | null;
  "Days Delay": number | null;
}

/** Detail row from tbl_gost_stl_pending_payment (opened from a country line). */
export interface PendingPaymentDetailRow {
  id: string;
  "Days Delay": number | null;
  "Harvest": string | null;
  "Transmitter": number | null;
  "Detail": string | null;
  "Billing Type": string | null;
  "Created Date": string | null;
  "Aging": number | null;
  "Aging 2": string | null;
  "Bank Account 1": string | null;
  "Bank Account 2": string | null;
  "Bank Account 3": string | null;
  "Bank Account 4": string | null;
  "Bank Account 5": string | null;
  "Bank Account 6": string | null;
  "Bank Account 7": string | null;
  "Bank Account 8": string | null;
  "Bank Account 9": string | null;
  "Bank Account 10": string | null;
  "Bank Account 11": string | null;
  "Bank Account 12": string | null;
  "Bank Account 13": string | null;
  "Bank Account 14": string | null;
  "Bank Account 15": string | null;
  "Quantity 1": string | null;
  "Quantity 2": string | null;
  "Quantity 3": string | null;
  "Quantity 4": string | null;
  "Quantity 5": string | null;
  "Quantity 6": string | null;
  "Quantity 7": string | null;
  "Quantity 8": string | null;
  "Quantity 9": string | null;
  "Quantity 10": string | null;
  "Quantity 11": string | null;
  "Quantity 12": string | null;
  "Quantity 13": string | null;
  "Quantity 14": string | null;
  "Quantity 15": string | null;
  "Payment Detail 1": string | null;
  "Payment Detail 2": string | null;
  "Payment Detail 3": string | null;
  "Payment Detail 4": number | null;
  "Payment Detail 5": number | null;
  "Payment Detail 6": number | null;
  "Payment Detail 7": number | null;
  "Payment Detail 8": number | null;
  "Payment Detail 9": number | null;
  "Payment Detail 10": number | null;
  "Payment Detail 11": number | null;
  "Payment Detail 12": number | null;
  "Payment Detail 13": number | null;
  "Payment Detail 14": string | null;
  "Payment Detail 15": string | null;
}

/** Row from tbl_gost_stl_payment_ticket__history. */
export interface PaymentTicketHistoryRow {
  "Created Date": string | null;
  "Created By": string | null;
  "Action": string | null;
}

export interface CountRow {
  total: string;
}

export interface AttachmentPreview {
  userName: string;
  viewedAt: string;
}

/** One row of tbl_gost_attachment_view_logs. */
export interface AttachmentViewLogRow extends AttachmentPreview {
  attachmentId: string;
}

/** Attachment row from tbl_gost_attachment. */
export interface AttachmentRow {
  attachmentId: string;
  fileName: string | null;
  relativePath: string | null;
  contentType: string | null;
  /** col_bodylength, in bytes */
  size: number | null;
  createdDate: Date | null;
  lastModifiedDate: Date | null;
  createdBy: string | null;
  filePath: string | null;
  downloadCount: number;
}

/** Attachment with its view logs, as returned by the API. */
export interface PaymentTicketAttachment extends AttachmentRow {
  previewList: AttachmentPreview[];
}

// ─── Service DTOs ──────────────────────────────────────────────────────────────

export interface PaymentTicketDetails {
  ticketDetails: PaymentTicketRow;
  attachments: PaymentTicketAttachment[];
}

export interface CountryDetailsList {
  countryDetails: PendingPaymentRow[];
  pagination: Pagination;
}
