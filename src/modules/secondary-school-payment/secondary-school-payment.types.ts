// Secondary School Payment Ticket app — table gost.tbl_gost_stl_pendiente_secundaria (data team mapping).

/** Landing-table columns the UI may sort by (API names). */
export const SEC_TICKET_SORTABLE_COLS = [
  "ticketNumber",
  "broker",
  "beneficiary",
  "createdDate",
  "status",
  "team",
  "assignedUser",
] as const;

export type SecTicketSortCol = (typeof SEC_TICKET_SORTABLE_COLS)[number];

export interface SecTicketSortItem {
  col: SecTicketSortCol;
  dir: "asc" | "desc";
}

/** Filter panel + search box. Shared by get-data and get-filter-options; Joi fills the defaults. */
export interface SecTicketFilters {
  /** "Assigned Team" — col_bmcrf_sec_equipo__c, any of */
  team: string[];
  /** "Status" — col_bmcrf_sec_estado__c, any of */
  status: string[];
  /** "Beneficiary" — col_bmcrf_secpp_beneficiario__c, any of */
  beneficiary: string[];
  /** "Date of Creation" from — col_createddate on or after this day (YYYY-MM-DD) */
  createdDateFrom?: string;
  /** "Date of Creation" to — col_createddate on or before this day (YYYY-MM-DD, whole day included) */
  createdDateTo?: string;
  /** Search box: whole words; each must be a word of some landing-table column */
  globalSearch?: string;
}

/** Filters that have a dropdown in the filter panel. */
export type SecTicketOptionFilter = "team" | "status" | "beneficiary";

/** POST /secondary-school-payment/get-filter-options */
export type GetSecTicketFilterOptionsBody = SecTicketFilters;

/** POST /secondary-school-payment/get-data */
export interface GetSecTicketsBody extends SecTicketFilters {
  page: number;
  pageSize: number;
  sort: SecTicketSortItem[];
}

/** One row of the landing table. Comment = mapped DB column. */
export interface SecTicketRow {
  /** col_id — record id, used to open the ticket */
  id: string;
  /** col_name */
  ticketNumber: string | null;
  /** col_bmcrf_secpp_corredor__c (shown as "Corridor" in the UI) */
  broker: string | null;
  /** col_bmcrf_secpp_beneficiario__c */
  beneficiary: string | null;
  /** col_bmcrf_secpp_createddate_clone__c — a date, returned as "YYYY-MM-DD" */
  createdDate: string | null;
  /** col_bmcrf_sec_estado__c */
  status: string | null;
  /** col_bmcrf_sec_equipo__c */
  team: string | null;
  /** col_bmcrf_secpp_usuario_asignado__c */
  assignedUser: string | null;
}

export interface SecTicketList {
  tickets: SecTicketRow[];
  pagination: SspPagination;
}

/** Filter panel dropdown values. */
export type SecTicketFilterOptions = Record<SecTicketOptionFilter, string[]>;

// ─── Ticket details ──────────────────────────────────────────────────────────

/** Request body for history (ticket id only). */
export interface SspTicketIdBody {
  ticketId: string;
}

/** Request body for elevator details (paginated). */
export interface SspElevatorDetailsBody extends SspTicketIdBody {
  page: number;
  pageSize: number;
}

/** Generic DB row for detail sections. */
export type SspDetailRow = Record<string, unknown>;

export interface SspPagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface SspElevatorDetails {
  rows: SspDetailRow[];
  pagination: SspPagination;
}

/** One view of an attachment. */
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
export interface SspAttachment extends AttachmentRow {
  previewList: AttachmentPreview[];
}

export interface SspTicketDetails {
  ticket: SspDetailRow;
  attachments: SspAttachment[];
}
