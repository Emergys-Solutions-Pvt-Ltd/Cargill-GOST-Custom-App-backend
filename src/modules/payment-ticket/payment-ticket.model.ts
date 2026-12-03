import type { QueryResult } from "pg";
import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  CountRow,
  PaymentTicketAttachmentRow,
  PaymentTicketHistoryRow,
  PaymentTicketRow,
  PendingPaymentDetailRow,
  PendingPaymentRow,
} from "./payment-ticket.types.js";

/** Fetches the payment ticket header. Empty result if not found / deleted. */
export const queryPaymentTicketDetails = (
  ticketId: string,
): Promise<QueryResult<PaymentTicketRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT
      pt.col_id                                          AS "id",
      pt.col_bmcrf_ticket_number__c                      AS "Ticket Number",
      pt.col_bmcrf_team__c                               AS "Team",
      pt.col_bmcrf_client_name__c                        AS "Client Name",
      pt.col_bmcrf_status__c                             AS "Status",
      pt.col_bmcrf_createddateclone__c                   AS "Created Date Clone",
      pt.col_bmcrf_payment_priority__c                   AS "Payment Priority",
      pt.col_bmcrf_assigned_user__c                      AS "Assigned User",
      pt.col_bmcrf_observation__c                        AS "Observation",
      pt.col_bmcrf_settlement_observation__c             AS "Settlement Observation",
      pt.col_bmcrf_control_obseravation__c               AS "Control Observation",
      pt.col_bmcrf_payment_observation__c                AS "Payment Observation",
      pt.col_bmcrf_payment_control_observation__c        AS "Payment Control Observation",
      pt.col_bmcrf_approval_type__c                      AS "Approval Type",
      pt.col_bmcrf_approver_s_comments__c                AS "Approver's Comments",
      pt.col_bmcrf_approval_submitted_on__c              AS "Approval Submitted On",
      pt.col_bmcrf_remedyforce_ticket_number__c          AS "Remedyforce Ticket Number",
      pt.col_bmcrf_requested_bu_user__c                  AS "Requested BU User",
      pt.col_bmcrf_last_assigned_settlement_user__c      AS "Last Settlement User",
      pt.col_bmcrf_last_assigned_control_user__c         AS "Last Control User",
      pt.col_bmcrf_last_assigned_payment_user__c         AS "Last Payment User",
      pt.col_bmcrf_last_assigned_payment_control_user__c AS "Last Payment Control User"
    FROM ${ticketSchema}.tbl_gost_stl_payment_ticket pt
    WHERE pt.col_id = $1
      AND pt.col_isdeleted IS NOT TRUE
    LIMIT 1
  `;
  return getPool().query<PaymentTicketRow>(sql, [ticketId]);
};

/** Fetches one page of pending-payment lines linked to a payment ticket. */
export const queryPendingPayments = (
  ticketId: string,
  pageSize: number,
  offset: number,
): Promise<QueryResult<PendingPaymentRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT
      pp.col_id                       AS "id",
      pp.col_bmcrf_country_station__c AS "Country Station",
      pp.col_bmcrf_nro_doc__c         AS "Nro Doc",
      pp.col_bmcrf_client__c          AS "Client",
      pp.col_bmcrf_cuit__c::text      AS "CUIT",
      pp.col_bmcrf_doc_type__c        AS "Doc Type",
      pp.col_bmcrf_detail__c          AS "Detail",
      pp.col_bmcrf_balance_doc__c     AS "Balance Doc",
      pp.col_bmcrf_product__c         AS "Product",
      pp.col_bmcrf_payment_action__c  AS "Payment Action",
      pp.col_bmcrf_state__c           AS "State",
      pp.col_bmcrf_checkbox_test1__c  AS "Excuse interest",
      pp.col_bmcrf_checkbox_test2__c  AS "Readjustment",
      pp.col_bmcrf_doc_date__c        AS "Doc Date",
      pp.col_bmcrf_maturity_doc__c    AS "Maturity Doc",
      pp.col_bmcrf_days_delay__c      AS "Days Delay"
    FROM ${ticketSchema}.tbl_gost_stl_pending_payment pp
    WHERE pp.col_bmcrf_stl_payment_ticket__c = $1
      AND pp.col_isdeleted IS NOT TRUE
    ORDER BY pp.col_createddate ASC, pp.col_id ASC
    LIMIT $2 OFFSET $3
  `;
  return getPool().query<PendingPaymentRow>(sql, [ticketId, pageSize, offset]);
};

/** Fetches the detail fields of a single pending-payment line. Empty result if not found / deleted. */
export const queryPendingPaymentDetails = (
  pendingPaymentId: string,
): Promise<QueryResult<PendingPaymentDetailRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT
      pp.col_id                        AS "id",
      pp.col_bmcrf_days_delay__c       AS "Days Delay",
      pp.col_bmcrf_harvest__c          AS "Harvest",
      pp.col_bmcrf_transmitter__c      AS "Transmitter",
      pp.col_bmcrf_detail__c           AS "Detail",
      pp.col_bmcrf_billing_type__c     AS "Billing Type",
      pp.col_bmcrf_createddateclone__c AS "Created Date",
      pp.col_bmcrf_aging__c            AS "Aging",
      pp.col_bmcrf_aging_2__c          AS "Aging 2",
      pp.col_bmcrf_bank_account_1__c   AS "Bank Account 1",
      pp.col_bmcrf_cantidad_1__c       AS "Quantity 1",
      pp.col_bmcrf_payment_detail_1__c AS "Payment Detail 1"
    FROM ${ticketSchema}.tbl_gost_stl_pending_payment pp
    WHERE pp.col_id = $1
      AND pp.col_isdeleted IS NOT TRUE
    LIMIT 1
  `;
  return getPool().query<PendingPaymentDetailRow>(sql, [pendingPaymentId]);
};

/** Counts the pending-payment lines linked to a payment ticket. */
export const countPendingPayments = (ticketId: string): Promise<QueryResult<CountRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT COUNT(*) AS "total"
    FROM ${ticketSchema}.tbl_gost_stl_pending_payment pp
    WHERE pp.col_bmcrf_stl_payment_ticket__c = $1
      AND pp.col_isdeleted IS NOT TRUE
  `;
  return getPool().query<CountRow>(sql, [ticketId]);
};

/** Fetches attachments (with preview log) for a payment ticket. */
export const queryPaymentTicketAttachments = (
  ticketId: string,
): Promise<QueryResult<PaymentTicketAttachmentRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT
      a.col_id               AS "attachmentId",
      a.col_name             AS "title",
      a.col_contenttype      AS "contentType",
      a.col_lastmodifieddate AS "lastModifiedDate",
      a.col_created_by_user  AS "createdBy",
      a.col_s3absolutepath   AS "filePath",
      a.col_s3relativepath   AS "relativePath",
      a.col_download_count   AS "downloadCount",
      COALESCE(vl.preview_list, '[]'::json) AS "previewList"
    FROM ${ticketSchema}.tbl_gost_attachment a
    LEFT JOIN (
      SELECT
        col_attachment_id,
        json_agg(
          json_build_object('userName', col_user_name, 'viewedAt', col_viewed_at)
          ORDER BY col_viewed_at DESC
        ) AS preview_list
      FROM ${ticketSchema}.tbl_gost_attachment_view_logs
      GROUP BY col_attachment_id
    ) vl ON vl.col_attachment_id = a.col_id
    WHERE a.col_parentid = $1
      AND a.col_isdeleted IS NOT TRUE
    ORDER BY a.col_lastmodifieddate DESC
  `;
  return getPool().query<PaymentTicketAttachmentRow>(sql, [ticketId]);
};

/** Fetches all history entries for a payment ticket (newest first). */
export const queryPaymentTicketHistory = (
  ticketId: string,
): Promise<QueryResult<PaymentTicketHistoryRow>> => {
  const { ticketSchema } = getConfig();
  const sql = `
    SELECT
      h.col_createddate   AS "Created Date",
      h.col_createdbyname AS "Created By",
      h.col_action        AS "Action"
    FROM ${ticketSchema}.tbl_gost_stl_payment_ticket__history h
    WHERE h.col_parentid = $1
    ORDER BY h.col_createddate DESC, h.col_seq DESC, h.col_historyid DESC
  `;
  return getPool().query<PaymentTicketHistoryRow>(sql, [ticketId]);
};
