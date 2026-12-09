// Billing app — table gost.tbl_gost_stl_facturacion (data team mapping).

/** Landing-table columns the UI may sort by (API names). */
export const BILLING_SORTABLE_COLS = [
  "ticketNumber",
  "customer",
  "stockpiling",
  "billingAction",
  "team",
  "assignedUser",
  "status",
  "createdDate",
] as const;

export type BillingSortCol = (typeof BILLING_SORTABLE_COLS)[number];

export interface BillingSortItem {
  col: BillingSortCol;
  dir: "asc" | "desc";
}

/** Filter panel + search box. Shared by get-data and get-filter-options; Joi fills the defaults. */
export interface BillingFilters {
  /** Assigned Team — col_ownerid, any of */
  team: string[];
  /** Status — col_stl_estado__c, any of */
  status: string[];
  /** Customer — col_stl_farmer_name__c, any of */
  client: string[];
  /** col_createddate on or after this date (YYYY-MM-DD) */
  createdDateFrom?: string;
  /** col_createddate on or before this date, whole day included (YYYY-MM-DD) */
  createdDateTo?: string;
  /** Search box: whole words; each must be a word of some landing-table column (col_request_billing_load_search_vector) */
  globalSearch?: string;
}

/** Filters that have a dropdown in the filter panel. */
export type BillingOptionFilter = "team" | "status" | "client";

/** POST /billing/get-filter-options */
export type GetBillingFilterOptionsBody = BillingFilters;

/** POST /billing/get-data */
export interface GetBillingListBody extends BillingFilters {
  page: number;
  pageSize: number;
  sort: BillingSortItem[];
}

/** One row of the landing table. Comment = mapped DB column. */
export interface BillingListRow {
  /** col_id — record id, used to open the ticket */
  id: string;
  /** col_name */
  ticketNumber: string | null;
  /** col_stl_farmer_name__c (Client) */
  customer: string | null;
  /** col_stl_acopio__c (Collection / Stockpiling) */
  stockpiling: string | null;
  /** col_stl_accion_de_facturacion__c */
  billingAction: string | null;
  /** col_ownerid (Assigned Equipment / Team) */
  team: string | null;
  /** col_stl_assigned_user__c */
  assignedUser: string | null;
  /** col_stl_estado__c */
  status: string | null;
  /** col_createddate — timestamp */
  createdDate: Date | null;
}

export interface BillingListPagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface BillingList {
  tickets: BillingListRow[];
  pagination: BillingListPagination;
}

/** Filter panel dropdown values. */
export type BillingFilterOptions = Record<BillingOptionFilter, string[]>;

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
