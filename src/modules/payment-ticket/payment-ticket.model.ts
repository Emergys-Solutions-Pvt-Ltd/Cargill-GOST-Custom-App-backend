import type { QueryResult } from "pg";
import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  CountRow,
  AttachmentRow,
  AttachmentViewLogRow,
  PaymentTicketHistoryRow,
  PaymentTicketRow,
  PendingPaymentDetailRow,
  PendingPaymentRow,
} from "./payment-ticket.types.js";

// ═══ Ticket details page ═══════════════════════════════════════════════════════════

/** Fetches the payment ticket header. Empty result if not found. */
export const queryPaymentTicketDetails = (
  ticketId: string,
): Promise<QueryResult<PaymentTicketRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      pt.col_id                                          AS "id",
      pt.col_bmcrf_ticket_number__c                      AS "Ticket Number",
      pt.col_bmcrf_team__c                               AS "Team",
      pt.col_bmcrf_client_name__c                        AS "Client",
      pt.col_bmcrf_status__c                             AS "Status",
      pt.col_bmcrf_createddateclone__c::text             AS "Created Date",
      pt.col_bmcrf_payment_priority__c                   AS "Payment Priority",
      pt.col_bmcrf_assigned_user__c                      AS "Assigned User",
      pt.col_bmcrf_observation__c                        AS "BU Observation",
      pt.col_bmcrf_settlement_observation__c             AS "Settlement Observation",
      pt.col_bmcrf_control_obseravation__c               AS "Control Observation",
      pt.col_bmcrf_payment_observation__c                AS "Payment Observation",
      pt.col_bmcrf_payment_control_observation__c        AS "Payment Control Observation",
      pt.col_bmcrf_approval_type__c                      AS "Approval Type",
      pt.col_approver_comments                           AS "Approver's Comments",
      pt.col_bmcrf_approval_submitted_on__c              AS "Approval Submitted On",
      pt.col_bmcrf_remedyforce_ticket_number__c          AS "Remedyforce Ticket Number",
      pt.col_bmcrf_requested_bu_user__c                  AS "Requested BU User",
      pt.col_bmcrf_last_assigned_settlement_user__c      AS "Last Settlement User",
      pt.col_bmcrf_last_assigned_control_user__c         AS "Last Control User",
      pt.col_bmcrf_last_assigned_payment_user__c         AS "Last Payment User",
      pt.col_bmcrf_last_assigned_payment_control_user__c AS "Last Payment Control User"
    FROM ${gostSchema}.tbl_gost_stl_payment_ticket pt
    WHERE pt.col_id = $1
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
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      pp.col_id                       AS "id",
      pp.col_bmcrf_elevador__c AS "Country Station",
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
    FROM ${gostSchema}.tbl_gost_stl_pending_payment pp
    WHERE pp.col_bmcrf_stl_payment_ticket__c = $1
    ORDER BY pp.col_createddate ASC, pp.col_id ASC
    LIMIT $2 OFFSET $3
  `;
  return getPool().query<PendingPaymentRow>(sql, [ticketId, pageSize, offset]);
};

/** Fetches the detail fields of a single pending-payment line. Empty result if not found. */
export const queryPendingPaymentDetails = (
  ticketId: string,
): Promise<QueryResult<PendingPaymentDetailRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      pp.col_id                        AS "id",
      pp.col_bmcrf_days_delay__c       AS "Days Delay",
      pp.col_bmcrf_harvest__c          AS "Harvest",
      pp.col_bmcrf_transmitter__c      AS "Transmitter",
      pp.col_bmcrf_detail__c           AS "Detail",
      pp.col_bmcrf_billing_type__c     AS "Billing Type",
      pp.col_bmcrf_createddateclone__c::text AS "Created Date",
      pp.col_bmcrf_aging__c            AS "Aging",
      pp.col_bmcrf_aging_2__c          AS "Aging 2",
      pp.col_bmcrf_bank_account_1__c    AS "Bank Account 1",
      pp.col_bmcrf_bank_account_2__c    AS "Bank Account 2",
      pp.col_bmcrf_bank_account_3__c    AS "Bank Account 3",
      pp.col_bmcrf_bank_account_4__c    AS "Bank Account 4",
      pp.col_bmcrf_bank_account_5__c    AS "Bank Account 5",
      pp.col_bmcrf_bank_account_6__c    AS "Bank Account 6",
      pp.col_bmcrf_bank_account_7__c    AS "Bank Account 7",
      pp.col_bmcrf_bank_account_8__c    AS "Bank Account 8",
      pp.col_bmcrf_bank_account_9__c    AS "Bank Account 9",
      pp.col_bmcrf_bank_account_10__c   AS "Bank Account 10",
      pp.col_bmcrf_bank_account_11__c   AS "Bank Account 11",
      pp.col_bmcrf_bank_account_12__c   AS "Bank Account 12",
      pp.col_bmcrf_bank_account_13__c   AS "Bank Account 13",
      pp.col_bmcrf_bank_account_14__c   AS "Bank Account 14",
      pp.col_bmcrf_bank_account_15__c   AS "Bank Account 15",
      pp.col_bmcrf_cantidad_1__c        AS "Quantity 1",
      pp.col_bmcrf_cantidad_2__c        AS "Quantity 2",
      pp.col_bmcrf_cantidad_3__c        AS "Quantity 3",
      pp.col_bmcrf_cantidad_4__c        AS "Quantity 4",
      pp.col_bmcrf_cantidad_5__c        AS "Quantity 5",
      pp.col_bmcrf_cantidad_6__c        AS "Quantity 6",
      pp.col_bmcrf_cantidad_7__c        AS "Quantity 7",
      pp.col_bmcrf_cantidad_8__c        AS "Quantity 8",
      pp.col_bmcrf_cantidad_9__c        AS "Quantity 9",
      pp.col_bmcrf_cantidad_10__c       AS "Quantity 10",
      pp.col_bmcrf_cantidad_11__c       AS "Quantity 11",
      pp.col_bmcrf_cantidad_12__c       AS "Quantity 12",
      pp.col_bmcrf_cantidad_13__c       AS "Quantity 13",
      pp.col_bmcrf_cantidad_14__c       AS "Quantity 14",
      pp.col_bmcrf_cantidad_15__c       AS "Quantity 15",
      pp.col_bmcrf_payment_detail_1__c  AS "Payment Detail 1",
      pp.col_bmcrf_payment_detail_2__c  AS "Payment Detail 2",
      pp.col_bmcrf_payment_detail_3__c  AS "Payment Detail 3",
      pp.col_bmcrf_payment_detail_4__c  AS "Payment Detail 4",
      pp.col_bmcrf_payment_detail_5__c  AS "Payment Detail 5",
      pp.col_bmcrf_payment_detail_6__c  AS "Payment Detail 6",
      pp.col_bmcrf_payment_detail_7__c  AS "Payment Detail 7",
      pp.col_bmcrf_payment_detail_8__c  AS "Payment Detail 8",
      pp.col_bmcrf_payment_detail_9__c  AS "Payment Detail 9",
      pp.col_bmcrf_payment_detail_10__c AS "Payment Detail 10",
      pp.col_bmcrf_payment_detail_11__c AS "Payment Detail 11",
      pp.col_bmcrf_payment_detail_12__c AS "Payment Detail 12",
      pp.col_bmcrf_payment_detail_13__c AS "Payment Detail 13",
      pp.col_bmcrf_payment_detail_14__c AS "Payment Detail 14",
      pp.col_bmcrf_payment_detail_15__c AS "Payment Detail 15"
    FROM ${gostSchema}.tbl_gost_stl_pending_payment pp
    WHERE pp.col_bmcrf_stl_payment_ticket__c = $1
    LIMIT 1
  `;
  return getPool().query<PendingPaymentDetailRow>(sql, [ticketId]);
};

/** Counts the pending-payment lines linked to a payment ticket. */
export const countPendingPayments = (ticketId: string): Promise<QueryResult<CountRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT COUNT(*) AS "total"
    FROM ${gostSchema}.tbl_gost_stl_pending_payment pp
    WHERE pp.col_bmcrf_stl_payment_ticket__c = $1
  `;
  return getPool().query<CountRow>(sql, [ticketId]);
};

/**
 * Attachments of one ticket (tbl_gost_attachment.col_parentid = ticket id), newest
 * first. Their view logs come from getAttachmentViewLogsModel.
 */
export const getAttachmentsModel = async (ticketId: string): Promise<AttachmentRow[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AttachmentRow>(
    `SELECT col_id                           AS "attachmentId",
            col_name                         AS "fileName",
            col_s3relativepath               AS "relativePath",
            col_contenttype                  AS "contentType",
            col_bodylength::double precision AS "size",
            col_createddate                  AS "createdDate",
            col_lastmodifieddate             AS "lastModifiedDate",
            col_created_by_user              AS "createdBy",
            col_download_count               AS "downloadCount"
     FROM   ${gostSchema}.tbl_gost_attachment
     WHERE  col_parentid = $1
     ORDER  BY col_createddate DESC NULLS LAST, col_id`,
    [ticketId],
  );

  return result.rows;
};

/**
 * View logs of all attachments of one ticket, newest first. to_json keeps "viewedAt" as the
 * timestamp text the API has always returned (a plain column would be parsed to a Date).
 */
export const getAttachmentViewLogsModel = async (
  ticketId: string,
): Promise<AttachmentViewLogRow[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AttachmentViewLogRow>(
    `SELECT col_attachment_id      AS "attachmentId",
            col_user_name          AS "userName",
            to_json(col_viewed_at) AS "viewedAt"
     FROM   ${gostSchema}.tbl_gost_attachment_view_logs
     WHERE  col_attachment_id IN (
              SELECT col_id FROM ${gostSchema}.tbl_gost_attachment WHERE col_parentid = $1
            )
     ORDER  BY col_viewed_at DESC`,
    [ticketId],
  );

  return result.rows;
};

/** Fetches all history entries for a payment ticket (newest first). */
export const queryPaymentTicketHistory = (
  ticketId: string,
): Promise<QueryResult<PaymentTicketHistoryRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      h.col_createddate   AS "Created Date",
      h.col_createdbyname AS "Created By",
      h.col_action        AS "Action"
    FROM ${gostSchema}.tbl_gost_stl_payment_ticket__history h
    WHERE h.col_parentid = $1
    ORDER BY h.col_createddate DESC, h.col_seq DESC, h.col_historyid DESC
  `;
  return getPool().query<PaymentTicketHistoryRow>(sql, [ticketId]);
};
