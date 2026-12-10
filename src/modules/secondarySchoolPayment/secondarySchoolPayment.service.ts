import {
  countSspElevatorDetails,
  querySspElevatorDetails,
  querySspTicketDetail,
  querySspTicketHistory,
} from "./secondarySchoolPayment.model.js";
import type {
  SspDetailRow,
  SspElevatorDetails,
  SspTicketDetails,
} from "./secondarySchoolPayment.types.js";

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
