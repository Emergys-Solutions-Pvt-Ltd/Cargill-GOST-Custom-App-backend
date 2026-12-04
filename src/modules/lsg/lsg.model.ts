import type { QueryResult } from "pg";
import getPool from "../../config/db.js";
import type {
  LsgFarmerBankAccountsRow,
  LsgHistoryRow,
  LsgRow,
  LsgStockpillingRow,
} from "./lsg.types.js";

/**
 * Fetches LSGs matched by LSG col_id/name (e.g. "DEMOLSG00000000001", "LSG-000001")
 * or by a daily action ticket col_id/name (e.g. "DEMODAT00000000004") — the ticket's
 * farmer (col_bmcrf_stl_farmer_detail__c) is matched to the LSG client (col_bmcrf_cliente__c).
 * Each LSG has its attachments nested as an array.
 */
export const queryLsgDetail = (ticketId: string): Promise<QueryResult<LsgRow>> => {
  const sql = `
    SELECT
      json_build_object(
        'lsgId',                        l.col_id,
        'Ticket Number',                  l.col_name,
        'Assigned Equipment',             l.col_ownerid,
        'Client',                         l.col_bmcrf_cliente__c,
        'BU Name',                        l.col_bmcrf_bu_name__c,
        'AB Number',                      cli.col_name,
        'Creation Date',                  to_char(l.col_bmcrf_createddate_clone__c, 'YYYY-MM-DD'),
        'Broker Name',                    COALESCE(brk.col_bmcrf_farmer_name__c, l.col_bmcrf_corredor_name__c, l.col_bmcrf_corredor__c),
        'Country Station',                l.col_bmcrf_bu_country_station__c,
        'Assigned User',                  l.col_bmcrf_assigned_user__c,
        'Status',                         l.col_bmcrf_estado__c,
        'BU Observation',                 l.col_bmcrf_bu_observation__c,
        'Certification Observation',      l.col_bmcrf_certification_observation__c,
        'Settlement Observation',         l.col_bmcrf_settlement_observation__c,
        'Payment Observation',            l.col_bmcrf_payment_observation__c,
        'Settlement Control Observation', l.col_bmcrf_settlement_control_observation__c,
        'Payment Control Observation',    l.col_bmcrf_payment_control_observation__c
      ) AS "lsgDetails",
      COALESCE(
        json_agg(json_build_object('s3RelativePath', a.col_s3relativepath) ORDER BY a.col_createddate)
          FILTER (WHERE a.col_id IS NOT NULL),
        '[]'::json
      ) AS "attachments"
    FROM gost.tbl_gost_stl_lsg l
    LEFT JOIN gost.tbl_gost_stl_farmer_detail cli ON cli.col_id = l.col_bmcrf_cliente__c
    LEFT JOIN gost.tbl_gost_stl_farmer_detail brk ON brk.col_id = l.col_bmcrf_corredor__c
    LEFT JOIN gost.tbl_gost_attachment a
      ON a.col_parentid = l.col_id
     AND a.col_isdeleted IS NOT TRUE
    WHERE l.col_id = $1
    GROUP BY l.col_id, cli.col_id, brk.col_id;
  `;
  return getPool().query<LsgRow>(sql, [ticketId]);
};

/** Fetches the field-change history of a single LSG record, newest first. */
export const queryLsgHistory = (lsgId: string): Promise<QueryResult<LsgHistoryRow>> => {
  const sql = `
    SELECT
      h.col_historyid     AS "historyId",
      h.col_action        AS "action",
      h.col_createdbyname AS "createdByName",
      h.col_createddate   AS "createdDate"
    FROM gost.tbl_gost_bmcrf_stl_lsg__history h
    WHERE h.col_parentid = $1
    ORDER BY h.col_createddate DESC, h.col_seq DESC;
  `;
  return getPool().query<LsgHistoryRow>(sql, [lsgId]);
};

/**
 * Fetches one page of stockpilling lines (gost.tbl_gost_stl_lsg_line) for an LSG,
 * ordered by line name. `attached` is true when the line has at least one attachment.
 */
export const queryLsgStockpilling = (
  lsgId: string,
  pageSize: number,
  offset: number,
): Promise<QueryResult<LsgStockpillingRow>> => {
  const sql = `
    SELECT
      ll.col_id                            AS "lineId",
      ll.col_name                          AS "lineNumber",
      ll.col_bmcrf_acopio__c               AS "Stockpiling",
      ll.col_bmcrf_consignatario__c        AS "Consignee",
      ll.col_nro_de_documento__c           AS "Document Number",
      ll.col_bmcrf_tipo_de_carga__c        AS "Load Type",
      ll.col_accion_de_pago_liquidacion__c AS "Payment/Settlement Action"
    FROM gost.tbl_gost_stl_lsg_line ll
    WHERE ll.col_bmcrf_stl_lsg__c = $1
    ORDER BY ll.col_name, ll.col_id
    LIMIT $2 OFFSET $3;
  `;
  return getPool().query<LsgStockpillingRow>(sql, [lsgId, pageSize, offset]);
};

/** Counts the stockpilling lines of an LSG (for pagination). */
export const countLsgStockpilling = (lsgId: string): Promise<QueryResult<{ total: string }>> => {
  const sql = `
    SELECT COUNT(*) AS total
    FROM gost.tbl_gost_stl_lsg_line ll
    WHERE ll.col_bmcrf_stl_lsg__c = $1;
  `;
  return getPool().query<{ total: string }>(sql, [lsgId]);
};

/**
 * Fetches the Farmer Bank Accounts from the LSG of a farmer (LSG client).
 * col_bmcrf_cliente__c is an FK (not unique) — one farmer can own many LSGs — so the
 * most recent non-deleted LSG is picked deterministically.
 */
export const queryLsgFarmerBankAccounts = (
  farmerId: string,
): Promise<QueryResult<LsgFarmerBankAccountsRow>> => {
  const sql = `
    SELECT
      l.col_bmcrf_bank_account_1__c   AS "Bank Account 1",
      l.col_bmcrf_cantidad_1__c       AS "Quantity 1",
      l.col_bmcrf_payment_detail_1__c AS "Payment Detail 1"
    FROM gost.tbl_gost_stl_lsg l
    WHERE l.col_bmcrf_cliente__c = $1
      AND l.col_isdeleted IS NOT TRUE
    ORDER BY l.col_createddate DESC NULLS LAST, l.col_id DESC
    LIMIT 1;
  `;
  return getPool().query<LsgFarmerBankAccountsRow>(sql, [farmerId]);
};
