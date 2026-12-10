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

export interface DailyActionPagination {
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface DailyActionList {
  tickets: DailyActionRow[];
  pagination: DailyActionPagination;
}

/** Filter panel dropdown values. */
export type DailyActionFilterOptions = Record<DailyActionOptionFilter, string[]>;
