/** Request body for history (ticket id only). */
export interface SspTicketIdBody {
  spptTicketId: string;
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

export interface SspTicketDetails {
  ticket: SspDetailRow;
  attachments: SspDetailRow[];
}
