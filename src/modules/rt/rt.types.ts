import type { ErrorResult } from "../../types/common.js";

// RT app — table gost.tbl_gost_stl_rt (data team mapping).

/** POST /rt/get-ticket-details */
export interface GetRtTicketDetailsBody {
  /** Salesforce record id (col_id). */
  ticketId: string;
}

/**
 * "Ticket Details" card, in the data team's mapping order. Comment = mapped DB column.
 * "Not mapped yet" fields are always null for now. Show History is served by /rt/get-history.
 */
export interface RtTicketDetails {
  ticketId: string;
  /** col_name */
  ticketNumber: string | null;
  /** col_bmcrf_acopio__c */
  collection: string | null;
  /** col_bmcrf_cliente_emisor_name__c */
  issuerClient: string | null;
  /** col_bmcrf_cliente_receptor_name__c */
  receiverClient: string | null;
  /** col_bmcrf_condicion_para_recibir__c */
  conditionForReceivingGoods: string | null;
  /** col_bmcrf_intervino_corredor__c (text, e.g. "Si") */
  brokerInvolved: string | null;
  /** col_bmcrf_corredor__c */
  broker: string | null;
  /** col_bmcrf_contrato_de_servicio__c */
  serviceContract: string | null;
  /** col_bmcrf_producto__c */
  product: string | null;
  /** col_bmcrf_cosecha__c */
  harvest: string | null;
  /** col_bmcrf_gastos_de_flete__c */
  freightCharges: string | null;
  /** col_bmcrf_descuento_comercial__c — Commercial Discount (Commission + Parity) */
  commercialDiscount: string | null;
  /** col_bmcrf_traslada_servicios_al_receptor__c (text) */
  transferServicesToReceiver: string | null;
  /** col_bmcrf_kilos_totals_a_transferir__c (integer) */
  totalKilogramsToTransfer: number | null;
  /** col_createddate */
  creationDate: Date | null;
  /** col_bmcrf_bu_name__c */
  buName: string | null;
  /** col_bmcrf_bu_observation__c */
  buObservation: string | null;
  /** Not mapped yet */
  assignedEquipment: string | null;
  /** col_bmcrf_assigned_user__c */
  assignedUser: string | null;
  /** col_bmcrf_certification_observation__c */
  certificationObservation: string | null;
  /** col_bmcrf_rt__c */
  rt: string | null;
  /** col_bmcrf_j7_d__c — J7/D# */
  j7D: string | null;
  /** col_bmcrf_nc__c */
  nc: string | null;
  /** col_bmcrf_ri__c */
  ri: string | null;
  /** col_bmcrf_estado__c */
  status: string | null;
  /** col_bmcrf_control_observation__c */
  controlObservation: string | null;
}

export type GetRtTicketDetailsError = "NOT_FOUND";
/** Model result: the "Ticket Details" card of one ticket. */
export type GetRtTicketDetailsResult = RtTicketDetails | ErrorResult<GetRtTicketDetailsError>;

/** One file of the "Attachment" section — tbl_gost_attachment rows whose col_parentid is the ticket. */
export interface RtAttachmentDetail {
  /** col_id */
  attachmentId: string;
  /** col_name (file name shown on the card) */
  fileName: string | null;
  /** col_s3relativepath — used to view/download */
  relativePath: string | null;
  /** col_contenttype, e.g. application/pdf */
  contentType: string | null;
  /** col_bodylength, in bytes */
  size: number | null;
  /** col_createddate */
  createdDate: Date | null;
}

/** API response, keyed by page section. */
export interface RtTicketPage {
  ticketDetails: RtTicketDetails;
  attachmentDetails: RtAttachmentDetail[];
}
export type GetRtTicketPageResult = RtTicketPage | ErrorResult<GetRtTicketDetailsError>;

/** POST /rt/get-history */
export interface GetRtHistoryBody {
  /** Salesforce record id (col_id) of the RT ticket. */
  ticketId: string;
}

/** One entry of "Show History" — tbl_gost_bmcrf_stl_rt__history. */
export interface RtHistoryEntry {
  /** col_createddate */
  createdDate: Date | null;
  /** col_createdbyname */
  createdByName: string | null;
  /** col_action */
  action: string | null;
}

export interface RtHistoryResponse {
  history: RtHistoryEntry[];
}
