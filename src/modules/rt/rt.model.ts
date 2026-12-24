import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type { GetRtTicketDetailsResult, RtAttachmentDetail, RtTicketDetails } from "./rt.types.js";

/**
 * One RT ticket for the "Ticket Details" card.
 * Single table: tbl_gost_stl_rt. Columns follow the data team's mapping, in mapping order.
 */
export const getRtTicketDetailsModel = async (
  ticketId: string,
): Promise<GetRtTicketDetailsResult> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<RtTicketDetails>(
    `SELECT col_id                                       AS "ticketId",
            col_name                                     AS "ticketNumber",
            col_bmcrf_acopio__c                          AS "collection",
            col_bmcrf_cliente_emisor_name__c             AS "issuerClient",
            col_bmcrf_cliente_receptor_name__c           AS "receiverClient",
            col_bmcrf_condicion_para_recibir__c          AS "conditionForReceivingGoods",
            col_bmcrf_intervino_corredor__c              AS "brokerInvolved",
            col_bmcrf_corredor__c                        AS "broker",
            col_bmcrf_contrato_de_servicio__c            AS "serviceContract",
            col_bmcrf_producto__c                        AS "product",
            col_bmcrf_cosecha__c                         AS "harvest",
            col_bmcrf_gastos_de_flete__c                 AS "freightCharges",
            col_bmcrf_descuento_comercial__c             AS "commercialDiscount",
            col_bmcrf_traslada_servicios_al_receptor__c  AS "transferServicesToReceiver",
            col_bmcrf_kilos_totals_a_transferir__c::text AS "totalKilogramsToTransfer",
            col_createddate                              AS "creationDate",
            col_bmcrf_bu_name__c                         AS "buName",
            col_bmcrf_bu_observation__c                  AS "buObservation",
            col_ownerid                                  AS "assignedEquipment",
            col_bmcrf_assigned_user__c                   AS "assignedUser",
            col_bmcrf_certification_observation__c       AS "certificationObservation",
            col_bmcrf_rt__c                              AS "rt",
            col_bmcrf_j7_d__c                            AS "j7D",
            col_bmcrf_nc__c                              AS "nc",
            col_bmcrf_ri__c                              AS "ri",
            col_bmcrf_estado__c                          AS "status",
            col_bmcrf_control_observation__c             AS "controlObservation"
     FROM   ${gostSchema}.tbl_gost_stl_rt
     WHERE  col_id = $1`,
    [ticketId],
  );

  return result.rows[0] ?? { error: "NOT_FOUND" };
};

/**
 * "Attachment" section of one RT ticket: tbl_gost_attachment rows whose col_parentid is the
 * ticket, newest first.
 */
export const getRtAttachmentsModel = async (ticketId: string): Promise<RtAttachmentDetail[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<RtAttachmentDetail>(
    `SELECT col_id                           AS "attachmentId",
            col_name                         AS "fileName",
            col_s3relativepath               AS "relativePath",
            col_contenttype                  AS "contentType",
            col_bodylength::double precision AS "size",
            col_createddate                  AS "createdDate"
     FROM   ${gostSchema}.tbl_gost_attachment
     WHERE  col_parentid = $1
     ORDER  BY col_createddate DESC NULLS LAST, col_id`,
    [ticketId],
  );

  return result.rows;
};
