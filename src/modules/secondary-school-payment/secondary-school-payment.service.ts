import {
  countSspElevatorDetails,
  getSecTicketDistinctModel,
  getSecTicketsModel,
  querySspElevatorDetails,
  querySspTicketDetail,
  querySspTicketHistory,
} from "./secondary-school-payment.model.js";
import type {
  GetSecTicketsBody,
  SecTicketFilterOptions,
  SecTicketFilters,
  SecTicketList,
  SspDetailRow,
  SspElevatorDetails,
  SspTicketDetails,
} from "./secondary-school-payment.types.js";

// ─── Landing page ────────────────────────────────────────────────────────────

/** Landing table: { tickets, pagination }. */
export const getSecTicketsService = async ({
  page,
  pageSize,
  sort,
  ...filters
}: GetSecTicketsBody): Promise<SecTicketList> => {
  const { rows, total } = await getSecTicketsModel(filters, sort, page, pageSize);
  const totalPages = Math.ceil(total / pageSize);

  return {
    tickets: rows,
    pagination: {
      total,
      page,
      pageSize,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

/** Filter panel dropdowns: { team, status, beneficiary }, each narrowed by the other active filters. */
export const getSecTicketFilterOptionsService = async (
  filters: SecTicketFilters,
): Promise<SecTicketFilterOptions> => {
  const [team, status, beneficiary] = await Promise.all([
    getSecTicketDistinctModel("team", filters),
    getSecTicketDistinctModel("status", filters),
    getSecTicketDistinctModel("beneficiary", filters),
  ]);

  return { team, status, beneficiary };
};

// ─── Ticket details ──────────────────────────────────────────────────────────

/** Ticket record + attachments. Returns null if not found. */
export const fetchSecondaryTicketDetails = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<SspTicketDetails | null> => {
  const { rows } = await querySspTicketDetail(ticketId);

  const row = rows[0];
  if (!row) return null;

  // Attachments come back joined as a JSON array column; split them out to keep the { ticket, attachments } shape.
  const { attachments, ...ticket } = row;

  return {
    ticket,
    attachments: (attachments as SspDetailRow[] | null) ?? [],
  };
};

/** One page of elevator detail rows for a ticket, with pagination metadata. */
export const fetchSecondaryElevatorDetails = async ({
  ticketId,
  page,
  pageSize,
}: {
  ticketId: string;
  page: number;
  pageSize: number;
}): Promise<SspElevatorDetails> => {
  const offset = (page - 1) * pageSize;

  const [rowsResult, countResult] = await Promise.all([
    querySspElevatorDetails(ticketId, pageSize, offset),
    countSspElevatorDetails(ticketId),
  ]);

  const total = parseInt(countResult.rows[0]?.total ?? "0", 10);
  const totalPages = Math.ceil(total / pageSize);

  return {
    rows: rowsResult.rows,
    pagination: {
      total,
      page,
      pageSize,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

/** Field-change history rows for a ticket (empty array if none). */
export const fetchSecondaryTicketHistory = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<SspDetailRow[]> => {
  const { rows } = await querySspTicketHistory(ticketId);
  return rows;
};
