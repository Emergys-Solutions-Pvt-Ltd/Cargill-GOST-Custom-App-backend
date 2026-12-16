// Daily Action Entries app — table gost.tbl_gost_stl_daily_action_ticket (data team mapping).

/** Landing-table columns the UI may sort by (API names). */
export const DAILY_ACTION_SORTABLE_COLS = [
  "ticketNumber",
  "subsidiary",
  "farmerName",
  "createdDate",
  "status",
  "team",
  "assignedUser",
] as const;

export type DailyActionSortCol = (typeof DAILY_ACTION_SORTABLE_COLS)[number];

export interface DailyActionSortItem {
  col: DailyActionSortCol;
  dir: "asc" | "desc";
}

/** Filter panel + search box. Shared by get-data and get-filter-options; Joi fills the defaults. */
export interface DailyActionFilters {
  /** col_bmcrf_team__c — any of (dropdown) */
  team: string[];
  /** col_bmcrf_status__c — any of (dropdown) */
  status: string[];
  /** col_bmcrf_country_station__c — any of (dropdown) */
  subsidiary: string[];
  /** col_bmcrf_farmer_name__c contains this text (text box, case-insensitive) */
  farmerName?: string;
  /** col_bmcrf_assigned_user__c contains this text (text box, case-insensitive) */
  assignedUser?: string;
  /** col_createdateclone__c >= this date (YYYY-MM-DD) */
  createdDateFrom?: string;
  /** col_createdateclone__c <= this date (YYYY-MM-DD) */
  createdDateTo?: string;
  /** Search box: whole words; each must be a word of some landing-table column (col_daily_action_ticket_search_vector) */
  globalSearch?: string;
}

/** Filters that have a dropdown in the filter panel. */
export type DailyActionOptionFilter = "team" | "status" | "subsidiary";

/** POST /daily-action-entries/get-filter-options */
export type GetDailyActionFilterOptionsBody = DailyActionFilters;

/** POST /daily-action-entries/get-data */
export interface GetDailyActionListBody extends DailyActionFilters {
  page: number;
  pageSize: number;
  sort: DailyActionSortItem[];
}

/** One row of the landing table. Comment = mapped DB column. */
export interface DailyActionRow {
  /** col_id — record id, used to open the ticket */
  id: string;
  /** col_name */
  ticketNumber: string | null;
  /** col_bmcrf_country_station__c */
  subsidiary: string | null;
  /** col_bmcrf_farmer_name__c */
  farmerName: string | null;
  /** col_createdateclone__c — a date, returned as "YYYY-MM-DD" */
  createdDate: string | null;
  /** col_bmcrf_status__c */
  status: string | null;
  /** col_bmcrf_team__c */
  team: string | null;
  /** col_bmcrf_assigned_user__c */
  assignedUser: string | null;
}

export interface DailyActionList {
  tickets: DailyActionRow[];
  pagination: Pagination;
}

/** Filter panel dropdown values. */
export type DailyActionFilterOptions = Record<DailyActionOptionFilter, string[]>;

// ─── Request bodies (shapes guaranteed by daily-action-entries.validation.ts) ────────

/** Daily Action ticket's Salesforce id (tbl_gost_stl_daily_action_ticket.col_id). */
export interface TicketIdBody {
  ticketId: string;
}

/** Drill-down sections. Joi fills page / pageSize defaults. */
export interface TicketListBody extends TicketIdBody {
  page: number;
  pageSize: number;
}

// ─── DB rows (aliases are the English labels of the data mapping) ──────────────

export interface CountRow {
  total: string;
}

/** Header of the Daily Action Entries ticket details page (tbl_gost_stl_daily_action_ticket). */
export interface TicketDetailsRow {
  id: string;
  "Ticket Number": string | null;
  Subsidiary: string | null;
  "Farmer Name": string | null;
  Status: string | null;
  /** YYYY-MM-DD (col_createdateclone__c). */
  Date: string | null;
  Team: string | null;
  /** Assigned User per the mapping's DB column (col_bmcrf_assigned_user__c). */
  "Assigned User": string | null;
  /** The mapping's API name BMCRF_Assigned_User_Name__c (col_bmcrf_assigned_user_name__c). */
  "Assigned User Name": string | null;
  "Existing Ticket": string | null;
  "Certification Observations": string | null;
  "Settlement Observations": string | null;
  "Control Observations": string | null;
  "Payment Observations": string | null;
  "BU Observations": string | null;
  "Payment Control Observation": string | null;
  "Last Assigned User": string | null;
  "Last BU User": string | null;
  "Last Certification User": string | null;
  "Last Settlement User": string | null;
  "Last Control User": string | null;
  "Last Payment User": string | null;
  "Last Payment Control User": string | null;
  "Approval Submitted On": string | null;
}

/** One attachment of the ticket. relativePath is the S3 key (col_s3relativepath). */
export interface AttachmentRow {
  attachmentId: string;
  fileName: string | null;
  contentType: string | null;
  fileSize: number | null;
  relativePath: string | null;
  createdDate: Date | null;
  createdBy: string | null;
}

/** One "View History" entry — tbl_gost_stl_daily_action_ticket__history. */
export interface HistoryRow {
  /** col_createddate */
  createdDate: Date | null;
  /** col_createdbyname */
  createdByName: string | null;
  /** col_action */
  action: string | null;
}

/** tbl_gost_stl_authorization_sales_outstanding */
export interface AuthorizationSalesOutstandingRow {
  id: string;
  "Sales Number": string | null;
  "Sales Type": string | null;
  "SLIP Number": string | null;
  Product: string | null;
  "Peak Year": string | null;
  "Sales Price": number | null;
  "Tons Pending to Settle": number | null;
  "Available Tons": number | null;
  "Tons to be Settled": number | null;
  "Settlement Action": string | null;
  "Payment Action": string | null;
  "Priority Payment": string | null;
}

/** tbl_gost_stl_balance_producer */
export interface BalanceProducerRow {
  id: string;
  "Doc Number": number | null;
  Subsidiary: string | null;
  "Doc Type": string | null;
  Balance: number | null;
  State: string | null;
  Detail: string | null;
  "Billing Type": string | null;
  Product: string | null;
  "Peak Year": string | null;
  Action: string | null;
  "Settlement Exchange Value": number | null;
  "Payment Value To Apply": number | null;
  "Excuse interest": boolean | null;
  Readjustment: boolean | null;
}

/** tbl_gost_stl_services_pending_bill */
export interface ServicesPendingBillRow {
  id: string;
  Subsidiary: string | null;
  "Certificate (CPG)": number | null;
  "Receipt Type": string | null;
  Grain: string | null;
  "Peak Year": string | null;
  "Kgs Certificated": number | null;
  "Check In": string | null;
  Exchange: string | null;
}

/** tbl_gost_stl_bill_pending_freights */
export interface BillPendingFreightRow {
  id: string;
  Subsidiary: string | null;
  "Certificate (CPG)": number | null;
  "Receipt Type": string | null;
  Grain: string | null;
  "Peak Year": string | null;
  "Kgs Certificated": number | null;
  "Check In": string | null;
  Exchange: string | null;
}

/** tbl_gost_stl_unsold_stocks */
export interface UnsoldStockRow {
  id: string;
  Elevator: string | null;
  Product: string | null;
  Subtype: string | null;
  "Peak Year": string | null;
  "Kilos Cert": number | null;
}

// ─── Service DTOs ──────────────────────────────────────────────────────────────

/** Pagination block of the landing table and every drill-down section. */
export interface Pagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface TicketDetails {
  ticket: TicketDetailsRow;
  attachments: AttachmentRow[];
}

export interface TicketAttachments {
  attachments: AttachmentRow[];
}

/** Same shape as the other modules' history APIs: the UI uses one shared History modal. */
export interface TicketHistory {
  history: HistoryRow[];
}

export interface AuthorizationSalesOutstandingList {
  authorizationSalesOutstanding: AuthorizationSalesOutstandingRow[];
  pagination: Pagination;
}

export interface BalanceProducerList {
  balanceProducer: BalanceProducerRow[];
  pagination: Pagination;
}

export interface ServicesPendingBillsList {
  servicesPendingBills: ServicesPendingBillRow[];
  pagination: Pagination;
}

export interface BillPendingFreightsList {
  billPendingFreights: BillPendingFreightRow[];
  pagination: Pagination;
}

export interface UnsoldStocksList {
  unsoldStocks: UnsoldStockRow[];
  pagination: Pagination;
}
