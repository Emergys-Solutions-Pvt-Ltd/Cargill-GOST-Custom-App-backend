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

/** One row of the landing table. Comment = mapped DB column. */
export interface PaymentTicketRow {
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
  tickets: PaymentTicketRow[];
  pagination: PaymentTicketPagination;
}

/** Filter panel dropdown values. */
export type PaymentTicketFilterOptions = Record<PaymentTicketOptionFilter, string[]>;
