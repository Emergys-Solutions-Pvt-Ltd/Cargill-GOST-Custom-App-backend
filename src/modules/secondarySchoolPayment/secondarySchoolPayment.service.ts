import {
  countSspElevatorDetails,
  querySspAttachments,
  querySspElevatorDetails,
  querySspTicketDetail,
  querySspTicketHistory,
} from "./secondarySchoolPayment.model.js";
import type { SspDetailRow, SspElevatorDetails, SspTicketDetails } from "./secondarySchoolPayment.types.js";

/** Ticket record + attachments. Returns null if not found. */
export const fetchSecondaryTicketDetails = async ({
  spptTicketId,
}: {
  spptTicketId: string;
}): Promise<SspTicketDetails | null> => {
  const [detailResult, attachmentsResult] = await Promise.all([
    querySspTicketDetail(spptTicketId),
    querySspAttachments(spptTicketId),
  ]);

  const ticket = detailResult.rows[0];
  if (!ticket) return null;

  return {
    ticket,
    attachments: attachmentsResult.rows,
  };
};

/** One page of elevator detail rows for a ticket, with pagination metadata. */
export const fetchSecondaryElevatorDetails = async ({
  spptTicketId,
  page,
  pageSize,
}: {
  spptTicketId: string;
  page: number;
  pageSize: number;
}): Promise<SspElevatorDetails> => {
  const offset = (page - 1) * pageSize;

  const [rowsResult, countResult] = await Promise.all([
    querySspElevatorDetails(spptTicketId, pageSize, offset),
    countSspElevatorDetails(spptTicketId),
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
  spptTicketId,
}: {
  spptTicketId: string;
}): Promise<SspDetailRow[]> => {
  const { rows } = await querySspTicketHistory(spptTicketId);
  return rows;
};
