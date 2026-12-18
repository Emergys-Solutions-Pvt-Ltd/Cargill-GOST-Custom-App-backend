import {
  countSspElevatorDetails,
  getAttachmentsModel,
  getAttachmentViewLogsModel,
  getSecTicketDistinctModel,
  getSecTicketsModel,
  querySspElevatorDetails,
  querySspTicketDetail,
  querySspTicketHistory,
} from "./secondary-school-payment.model.js";
import type {
  AttachmentRow,
  AttachmentViewLogRow,
  GetSecTicketsBody,
  SecTicketFilterOptions,
  SecTicketFilters,
  SecTicketList,
  SspAttachment,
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

/** Adds each attachment's view logs as its previewList (empty array if never viewed). */
const addPreviewLists = (
  attachments: AttachmentRow[],
  viewLogs: AttachmentViewLogRow[],
): SspAttachment[] =>
  attachments.map((attachment) => ({
    ...attachment,
    previewList: viewLogs
      .filter((log) => log.attachmentId === attachment.attachmentId)
      .map(({ userName, viewedAt }) => ({ userName, viewedAt })),
  }));

/** Ticket record, attachments and their view logs, fetched in parallel. Returns null if not found. */
export const fetchSecondaryTicketDetails = async ({
  ticketId,
}: {
  ticketId: string;
}): Promise<SspTicketDetails | null> => {
  const [ticketResult, attachments, viewLogs] = await Promise.all([
    querySspTicketDetail(ticketId),
    getAttachmentsModel(ticketId),
    getAttachmentViewLogsModel(ticketId),
  ]);

  const ticket = ticketResult.rows[0];
  if (!ticket) return null;

  return { ticket, attachments: addPreviewLists(attachments, viewLogs) };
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
