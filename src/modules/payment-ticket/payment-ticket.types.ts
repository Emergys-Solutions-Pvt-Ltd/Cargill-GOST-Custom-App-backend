import type { Pagination } from "../ticket/ticket.types.js";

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
  /** Pending-payment line id (tbl_gost_stl_pending_payment.col_id). */
  pendingPaymentId: string;
}

// ─── DB rows ───────────────────────────────────────────────────────────────────

/** Header row from tbl_gost_stl_payment_ticket. */
export interface PaymentTicketRow {
  id: string;
  "Ticket Number": string | null;
  "Team": string | null;
  "Client Name": string | null;
  "Status": string | null;
  "Created Date Clone": string | null;
  "Payment Priority": string | null;
  "Assigned User": string | null;
  "Observation": string | null;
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
  "Quantity 1": string | null;
  "Payment Detail 1": string | null;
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

/** Attachment row from tbl_gost_attachment (+ aggregated view logs). */
export interface PaymentTicketAttachmentRow {
  attachmentId: string;
  title: string | null;
  contentType: string | null;
  lastModifiedDate: string | null;
  createdBy: string | null;
  filePath: string | null;
  relativePath: string | null;
  downloadCount: number;
  previewList: AttachmentPreview[];
}

// ─── Service DTOs ──────────────────────────────────────────────────────────────

export interface PaymentTicketDetails {
  ticketDetails: PaymentTicketRow;
  attachments: PaymentTicketAttachmentRow[];
}

export interface CountryDetailsList {
  countryDetails: PendingPaymentRow[];
  pagination: Pagination;
}
