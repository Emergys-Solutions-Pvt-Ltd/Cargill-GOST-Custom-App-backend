import {
  querySspAttachments,
  querySspElevatorDetails,
  querySspTicketDetail,
} from "./secondarySchoolPayment.model.js";
import type { SspTicketDetails } from "./secondarySchoolPayment.types.js";

/** Ticket record + elevator details + attachments. Returns null if not found. */
export const fetchSecondaryTicketDetails = async ({
  spptTicketId,
}: {
  spptTicketId: string;
}): Promise<SspTicketDetails | null> => {
  const [detailResult, elevatorResult, attachmentsResult] = await Promise.all([
    querySspTicketDetail(spptTicketId),
    querySspElevatorDetails(spptTicketId),
    querySspAttachments(spptTicketId),
  ]);

  const ticket = detailResult.rows[0];
  if (!ticket) return null;

  return {
    ticket,
    elevatorDetails: elevatorResult.rows,
    attachments: attachmentsResult.rows,
  };
};
