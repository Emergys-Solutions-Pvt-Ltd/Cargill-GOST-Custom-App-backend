import type { QueryResult } from "pg";
import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type { SspDetailRow } from "./secondarySchoolPayment.types.js";

/** Schema holding the GOST tables (GOST_SCHEMA env, default "gost"). Read per call, after config is loaded. */
const gostSchema = (): string => getConfig().gostSchema;

/** Fetches a secondary school payment ticket record by col_id. */
export const querySspTicketDetail = (ticketId: string): Promise<QueryResult<SspDetailRow>> => {
  const sql = `
   SELECT
      t.col_id                                 AS "ticketId",
      t.col_name                               AS "Ticket Number",
      t.col_bmcrf_secpp_ab_beneficiario__c AS "AB Beneficiary",
      t.col_bmcrf_secpp_beneficiario__c AS "Beneficiary",
      t.col_createddate   AS "Date of Creation",
      t.col_bmcrf_secpp_usuario_asignado__c AS "Assigned User",
t. col_bmcrf_sec_equipo__c AS "Team",
t.col_bmcrf_sec_estado__c AS "Status",
t.col_bmcrf_sec_payment_priority__c AS "Payment Priority",
t.col_total_debits__c AS "Total Debits",
 t.col_total_balanced_docs__c AS "Total Credits",
t.col_bmcrf_sec_observacio_n_de_pagos__c AS "Payment Observations",
t.col_observacion_de_liquidacion__c AS "Liquidation Observations",
t.col_bmcrf_number_of_the_payment_in_jde__c AS "Paid IDs",
t.col_id_liquidacion__c AS "Settlement ID",
t.col_bmcrf_sec_observacio_n_de_cdp__c AS "CDP Observation",
t.col_observacion_de_control__c AS "Control Observations",
t.col_bmcrf_secpp_last_assigned_control_user__c AS "Last Control User",
t.col_bmcrf_sec_last_paying_user__c AS "Last Paid User",
      att.attachments                          AS "attachments"

    FROM ${gostSchema()}.tbl_gost_stl_pendiente_secundaria t
    LEFT JOIN LATERAL (
      SELECT COALESCE(
        json_agg(
          json_build_object(
            'attachmentId',     a.col_id,
            'title',            a.col_name,
            'contentType',      a.col_contenttype,
            -- same ISO-UTC format the pg timestamp parser produces for top-level columns
            'lastModifiedDate', to_char(a.col_lastmodifieddate, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
            'createdBy',        a.col_created_by_user,
            'filePath',         a.col_s3absolutepath,
            'relativePath',     a.col_s3relativepath,
            'downloadCount',    a.col_download_count,
            'previewList',      COALESCE(vl.preview_list, '[]'::json)
          )
          ORDER BY a.col_lastmodifieddate DESC
        ),
        '[]'::json
      ) AS attachments
      FROM ${gostSchema()}.tbl_gost_attachment a
      LEFT JOIN (
        SELECT
          col_attachment_id,
          json_agg(
            json_build_object('userName', col_user_name, 'viewedAt', col_viewed_at)
            ORDER BY col_viewed_at DESC
          ) AS preview_list
        FROM ${gostSchema()}.tbl_gost_attachment_view_logs
        GROUP BY col_attachment_id
      ) vl ON vl.col_attachment_id = a.col_id
      WHERE a.col_parentid = t.col_id
        AND COALESCE(a.col_isdeleted, false) = false
    ) att ON true
    WHERE t.col_id = $1
      AND COALESCE(t.col_isdeleted, false) = false
    LIMIT 1
  `;

  return getPool().query<SspDetailRow>(sql, [ticketId]);
};

/** Fetches one page of elevator detail rows (payment_secundaria_ticket) linked to a ticket. */
export const querySspElevatorDetails = (
  ticketId: string,
  pageSize: number,
  offset: number,
): Promise<QueryResult<SspDetailRow>> => {
  const sql = `
    SELECT
s.col_id AS "elevatorDetailId",
s.col_name AS "Name",
s.col_secpen_bmcrf_elevador__c AS "Elevator",
s.col_secpen_bmcrf_nro_doc__c AS "NRO Doc",
s.col_secpen_bmcrf_client__c AS "Client",
s.col_bmcrf_secpen_cuit__c AS "CUIT",
s.col_secpen_bmcrf_doc_type__c AS "Document Type",
s.col_secpen_bmcrf_detail__c AS "Detail",
s.col_bmcrf_secpen_balance_doc__c AS "Balance Doc",
s.col_secpen_accio_n_de_pago__c AS "Payment Action",
s.col_bmcrf_secpen_fecha_emission__c AS "Issue Date",
s.col_bmcrf_secpen_contrato__c AS "Contract",
s.col_bmcrf_secpen_doc_incluidos__c AS "Included Documents",
s.col_bmcrf_secpen_combobox__c AS "Combo Box",
s.col_bmcrf_secpen_observaciones__c AS "Remarks",
s.col_secpen_ab_vendedor__c AS "AB Seller",
s.col_secpen_vendedor__c AS "Seller"

    FROM ${gostSchema()}.tbl_gost_stl_payment_secundaria_ticket s
    WHERE s.col_stl_pendiente_secundaria__c = $1
      AND COALESCE(s.col_isdeleted, false) = false
    ORDER BY s.col_createddate DESC, s.col_id
    LIMIT $2 OFFSET $3
  `;

  return getPool().query<SspDetailRow>(sql, [ticketId, pageSize, offset]);
};

/** Counts elevator detail rows linked to a ticket (for pagination). */
export const countSspElevatorDetails = (
  ticketId: string,
): Promise<QueryResult<{ total: string }>> => {
  const sql = `
    SELECT COUNT(*) AS total
    FROM ${gostSchema()}.tbl_gost_stl_payment_secundaria_ticket s
    WHERE s.col_stl_pendiente_secundaria__c = $1
      AND COALESCE(s.col_isdeleted, false) = false
  `;

  return getPool().query<{ total: string }>(sql, [ticketId]);
};

/** Fetches field-change history for a ticket, newest first (same order as Billing and LSG history). */
export const querySspTicketHistory = (ticketId: string): Promise<QueryResult<SspDetailRow>> => {
  const sql = `
    SELECT
      h.col_historyid     AS "historyId",
      h.col_createddate   AS "Date",
      h.col_createdbyname AS "User",
      h.col_fieldlabel    AS "Field",
      h.col_action        AS "Action"
    FROM ${gostSchema()}.tbl_gost_stl_pendiente_secundaria__history h
    WHERE h.col_parentid = $1
    ORDER BY h.col_createddate DESC, h.col_seq DESC
  `;

  return getPool().query<SspDetailRow>(sql, [ticketId]);
};
