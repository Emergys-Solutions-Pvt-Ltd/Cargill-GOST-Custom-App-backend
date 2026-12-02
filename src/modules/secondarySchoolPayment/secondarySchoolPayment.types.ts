/** Request body for POST /secondary-school-payment/get-secondaryticket-details. */
export interface SspTicketIdBody {
  spptTicketId: string;
}

/** Generic DB row for detail sections. */
export type SspDetailRow = Record<string, unknown>;

export interface SspTicketDetails {
  ticket: SspDetailRow;
  elevatorDetails: SspDetailRow[];
  attachments: SspDetailRow[];
}
