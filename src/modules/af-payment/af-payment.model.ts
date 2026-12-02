import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  AfPaymentAttachmentDetail,
  AfPaymentBankAccountDetail,
  AfPaymentHistoryEntry,
  AfPaymentStockpilingRow,
  GetAfPaymentBankAccountDetailsResult,
  GetAfPaymentStockpilingDetailsBody,
  AfPaymentTicketDetails,
  GetAfPaymentTicketDetailsResult,
} from "./af-payment.types.js";

/**
 * One AF payment ticket for the "Ticket Details" card.
 * Single table: tbl_gost_stl_pago_af. Columns follow the data team's mapping, in mapping order.
 * Fields with no column yet return NULL (TODO: map when the data team adds them).
 */
export const getAfPaymentTicketDetailsModel = async (
  ticketId: string,
): Promise<GetAfPaymentTicketDetailsResult> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AfPaymentTicketDetails>(
    `SELECT col_id                                AS "ticketId",
            col_name                              AS "ticketNumber",
            col_ownerid                           AS "assignedEquipment",
            col_bmcrf_cliente__c                  AS "client",
            col_bmcrf_bu_name__c                  AS "buName",
            col_bmcrf_cliente__c                  AS "abNumber",
            col_bmcrf_createddate_clone__c::text  AS "creationDate",
            col_bmcrf_bu_country_station__c       AS "countryStation",
            NULL::text                            AS "customerBankAccounts",
            col_bmcrf_assigned_user__c            AS "assignedUser",
            col_bmcrf_estado__c                   AS "status",
            col_bmcrf_bu_observation__c           AS "buObservation",
            col_bmcrf_payment_observation__c      AS "paymentObservation",
            col_bmcrf_control_observation__c      AS "paymentControlObservation"
     FROM   ${gostSchema}.tbl_gost_stl_pago_af
     WHERE  col_id = $1`,
    [ticketId],
  );

  return result.rows[0] ?? { error: "NOT_FOUND" };
};

/**
 * "Attachment" section of one AF payment: tbl_gost_attachment rows whose col_parentid is the
 * ticket, newest first. Deleted files are skipped.
 */
export const getAfPaymentAttachmentsModel = async (
  ticketId: string,
): Promise<AfPaymentAttachmentDetail[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AfPaymentAttachmentDetail>(
    `SELECT col_id                           AS "attachmentId",
            col_name                         AS "fileName",
            col_s3relativepath               AS "relativePath",
            col_contenttype                  AS "contentType",
            col_bodylength::double precision AS "size",
            col_createddate                  AS "createdDate"
     FROM   ${gostSchema}.tbl_gost_attachment
     WHERE  col_parentid = $1
       AND  col_isdeleted IS NOT TRUE
     ORDER  BY col_createddate DESC NULLS LAST, col_id`,
    [ticketId],
  );

  return result.rows;
};

/**
 * "Stockpiling Details" table of one AF payment: tbl_gost_stl_pago_af_line rows whose lookup
 * col_bmcrf_stl_pago_af__c points to the AF payment. Oldest first; col_id keeps pages stable.
 */
export const getAfPaymentStockpilingDetailsModel = async ({
  ticketId,
  page,
  pageSize,
}: GetAfPaymentStockpilingDetailsBody): Promise<{
  rows: AfPaymentStockpilingRow[];
  totalItems: number;
}> => {
  const { gostSchema } = getConfig();
  const where = `FROM ${gostSchema}.tbl_gost_stl_pago_af_line WHERE col_bmcrf_stl_pago_af__c = $1`;

  const [rowsResult, countResult] = await Promise.all([
    getPool().query<AfPaymentStockpilingRow>(
      `SELECT col_id                              AS "lineId",
              col_bmcrf_acopio__c                 AS "stockpiling",
              col_bmcrf_nro_de_documento__c       AS "documentNumber",
              col_bmcrf_tipo_de_anticipo__c       AS "typeOfAdvance",
              col_bmcrf_validacion_del_boleto__c  AS "ticketValidation",
              col_bmcrf_accion__c                 AS "action",
              col_bmcrf_prioridad_de_pago__c      AS "paymentPriority"
       ${where}
       ORDER  BY col_createddate ASC NULLS LAST, col_id ASC
       LIMIT  $2 OFFSET $3`,
      [ticketId, pageSize, (page - 1) * pageSize],
    ),
    getPool().query<{ total: string }>(`SELECT COUNT(*) AS total ${where}`, [ticketId]),
  ]);

  return { rows: rowsResult.rows, totalItems: Number(countResult.rows[0]!.total) };
};

/** Bank account of one AF payment. NOT_FOUND if the ticket doesn't exist. */
export const getAfPaymentBankAccountDetailsModel = async (
  ticketId: string,
): Promise<GetAfPaymentBankAccountDetailsResult> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AfPaymentBankAccountDetail>(
    `SELECT col_bmcrf_bank_account_1__c   AS "bankAccount",
            col_bmcrf_cantidad_1__c       AS "quantity",
            col_bmcrf_payment_detail_1__c AS "paymentDetail"
     FROM   ${gostSchema}.tbl_gost_stl_pago_af
     WHERE  col_id = $1`,
    [ticketId],
  );
  const bankAccountDetails = result.rows[0];

  return bankAccountDetails ? { bankAccountDetails } : { error: "NOT_FOUND" };
};

/**
 * "Show History" of one AF payment: tbl_gost_bmcrf_stl_pago_af__history rows whose col_parentid
 * is the ticket, newest first (col_seq breaks ties). Unknown ticket → empty list.
 */
export const getAfPaymentHistoryModel = async (
  ticketId: string,
): Promise<AfPaymentHistoryEntry[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AfPaymentHistoryEntry>(
    `SELECT col_createddate   AS "createdDate",
            col_createdbyname AS "createdByName",
            col_action        AS "action"
     FROM   ${gostSchema}.tbl_gost_bmcrf_stl_pago_af__history
     WHERE  col_parentid = $1
     ORDER  BY col_createddate DESC NULLS LAST, col_seq DESC`,
    [ticketId],
  );

  return result.rows;
};
