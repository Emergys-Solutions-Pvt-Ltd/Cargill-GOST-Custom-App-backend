// LSG app — table gost.tbl_gost_stl_lsg (data team mapping).

/** Landing-table columns the UI may sort by (API names). */
export const LSG_SORTABLE_COLS = [
  "ticketNumber",
  "customer",
  "team",
  "assignedUser",
  "status",
  "createdDate",
] as const;

export type LsgSortCol = (typeof LSG_SORTABLE_COLS)[number];

export interface LsgSortItem {
  col: LsgSortCol;
  dir: "asc" | "desc";
}

/** Filter panel + search box. Shared by get-data and get-filter-options; Joi fills the defaults. */
export interface LsgFilters {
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
  /** Search box: whole words; each must be a word of some landing-table column (col_lsg_search_vector) */
  globalSearch?: string;
}

/** Filters that have a dropdown in the filter panel. */
export type LsgOptionFilter = "team" | "status" | "client";

/** POST /lsg/get-filter-options */
export type GetLsgFilterOptionsBody = LsgFilters;

/** POST /lsg/get-data */
export interface GetLsgListBody extends LsgFilters {
  page: number;
  pageSize: number;
  sort: LsgSortItem[];
}

/** One row of the landing table. Comment = mapped DB column. */
export interface LsgListRow {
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

export interface LsgListPagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface LsgList {
  tickets: LsgListRow[];
  pagination: LsgListPagination;
}

/** Filter panel dropdown values. */
export type LsgFilterOptions = Record<LsgOptionFilter, string[]>;
