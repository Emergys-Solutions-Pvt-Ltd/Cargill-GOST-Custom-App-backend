import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  AdjustmentTicketDetails,
  AttachmentDetail,
  BankAccountDetail,
  GetBankAccountDetailsResult,
  HistoryEntry,
  CountryDetailRow,
  GetCountryDetailsBody,
  GetTicketDetailsResult,
} from "./adjustment.types.js";

/**
 * One adjustment ticket for the "Ticket Details" card.
 * Single table: tbl_gost_stl_request_adjustment_load. Columns follow the data team's mapping,
 * in mapping order. Fields with no column yet return NULL (TODO: map when the data team adds them).
 */
export const getTicketDetailsModel = async (ticketId: string): Promise<GetTicketDetailsResult> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AdjustmentTicketDetails>(
    `SELECT col_id                                  AS "ticketId",
            col_name                                AS "ticketNumber",
            col_stl_cliente__c                      AS "client",
            NULL::text                              AS "abNumber",
            col_stl_corredor__c                     AS "broker",
            col_stl_acopio__c                       AS "collection",
            col_stl_documento_asociado__c           AS "relatedDocument",
            col_stl_instrumento_de_ajuste__c        AS "adjustmentInstrument",
            col_stl_accion_de_liquidacion_pago__c   AS "relatedDocumentNumber",
            col_stl_moneda__c                       AS "currency",
            col_stl_total__c                        AS "rate",
            col_stl_tarifa__c                       AS "total",
            col_stl_motivo_del_ajuste__c            AS "adjustmentReason",
            col_stl_observaciones__c                AS "observations",
            col_stl_payments_reviews__c             AS "paymentReviews",
            col_stl_n_de_ajuste__c                  AS "adjustmentNumber",
            NULL::text                              AS "requestedBuUser",
            col_stl_revisi_n_de_pag__c              AS "lastPaymentUser",
            NULL::text                              AS "assignedEquipment",
            col_stl_usuarion_asignado__c            AS "assignedUser",
            col_created_time__c                     AS "creationDate",
            col_stl_producto__c                     AS "product",
            col_stl_concepto_de_ajuste__c           AS "adjustmentConcept",
            col_stl_acopiador_productor__c          AS "collectorProducer",
            col_stl_cosecha__c                      AS "harvest",
            col_stl_comercial_solicitante__c        AS "requestingSalesRepresentative",
            col_stl_toneladas_ajustadas__c          AS "adjustedTons",
            col_stl_accion_de_liquidacion_pago__c   AS "settlementPaymentAction",
            col_stl_estado__c                       AS "status",
            NULL::text                              AS "certificationComment",
            col_stl_payment_control_comments__c     AS "paymentControlComments",
            NULL::text                              AS "lastCertificationUser",
            NULL::text                              AS "lastPaymentControlUser"
     FROM   ${gostSchema}.tbl_gost_stl_request_adjustment_load
     WHERE  col_id = $1`,
    [ticketId],
  );

  return result.rows[0] ?? { error: "NOT_FOUND" };
};

/**
 * "Country Details" table of one adjustment: tbl_gost_stl_pending_payment rows whose lookup
 * col_stl_request_adjustment_load__c points to the adjustment. Oldest first; col_id keeps pages stable.
 */
export const getCountryDetailsModel = async ({
  ticketId,
  page,
  pageSize,
}: GetCountryDetailsBody): Promise<{ rows: CountryDetailRow[]; totalItems: number }> => {
  const { gostSchema } = getConfig();
  const where = `FROM ${gostSchema}.tbl_gost_stl_pending_payment WHERE col_stl_request_adjustment_load__c = $1`;

  const [rowsResult, countResult] = await Promise.all([
    getPool().query<CountryDetailRow>(
      `SELECT col_bmcrf_elevador__c         AS "countryStation",
              col_bmcrf_nro_doc__c          AS "documentNumber",
              col_bmcrf_cuit__c             AS "taxId",
              col_bmcrf_doc_type__c         AS "documentType",
              col_bmcrf_detail__c           AS "detail",
              col_bmcrf_balance_doc__c      AS "balanceDocument",
              col_bmcrf_product__c          AS "product",
              col_bmcrf_payment_action__c   AS "paymentAction",
              col_bmcrf_state__c            AS "status",
              col_bmcrf_checkbox_test1__c   AS "excuseInterest",
              col_bmcrf_checkbox_test2__c   AS "readjustment",
              col_bmcrf_doc_date__c         AS "documentDate",
              col_bmcrf_maturity_doc__c     AS "maturityDate",
              col_bmcrf_days_delay__c       AS "daysDelay"
       ${where}
       ORDER  BY col_createddate ASC NULLS LAST, col_id ASC
       LIMIT  $2 OFFSET $3`,
      [ticketId, pageSize, (page - 1) * pageSize],
    ),
    getPool().query<{ total: string }>(`SELECT COUNT(*) AS total ${where}`, [ticketId]),
  ]);

  return { rows: rowsResult.rows, totalItems: Number(countResult.rows[0]!.total) };
};

/**
 * "Attachment" section of one adjustment: tbl_gost_attachment rows whose col_parentid is the
 * ticket, newest first. Deleted files are skipped.
 */
export const getAttachmentsModel = async (ticketId: string): Promise<AttachmentDetail[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AttachmentDetail>(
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

/** Farmer bank account of one adjustment ("View Account Details"). NOT_FOUND if the ticket doesn't exist. */
export const getBankAccountDetailsModel = async (
  ticketId: string,
): Promise<GetBankAccountDetailsResult> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<BankAccountDetail>(
    `SELECT col_bmcrf_bank_account_1__c   AS "bankAccount",
            col_bmcrf_cantidad_1__c       AS "amount",
            col_bmcrf_payment_detail_1__c AS "paymentDetail"
     FROM   ${gostSchema}.tbl_gost_stl_request_adjustment_load
     WHERE  col_id = $1`,
    [ticketId],
  );
  const bankAccountDetails = result.rows[0];

  return bankAccountDetails ? { bankAccountDetails } : { error: "NOT_FOUND" };
};

/**
 * "View History" of one adjustment: tbl_gost_bmcrf_stl_request_adjustment_load__history rows whose
 * col_parentid is the ticket, newest first (col_seq breaks ties). Unknown ticket → empty list.
 */
export const getHistoryModel = async (ticketId: string): Promise<HistoryEntry[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<HistoryEntry>(
    `SELECT col_createddate   AS "createdDate",
            col_createdbyname AS "createdByName",
            col_action        AS "action"
     FROM   ${gostSchema}.tbl_gost_bmcrf_stl_request_adjustment_load__history
     WHERE  col_parentid = $1
     ORDER  BY col_createddate DESC NULLS LAST, col_seq DESC`,
    [ticketId],
  );

  return result.rows;
};
