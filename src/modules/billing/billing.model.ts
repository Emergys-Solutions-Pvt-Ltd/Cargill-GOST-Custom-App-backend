import type { QueryResult } from "pg";
import getPool from "../../config/db.js";
import type { BillingHistoryRow, BillingRow } from "./billing.types.js";

/** Fetches billing details for a ticket. */
export const queryTicketBillingDetails = (ticketId: string): Promise<QueryResult<BillingRow>> => {
  const sql = `
    SELECT
      b.col_id,
      b.col_name,
      b.col_stl_farmer_name__c,
      b.col_createddate,
      b.col_stl_acopio__c,
      b.col_stl_cosecha__c,
      b.col_stl_assigned_user__c,
      b.col_stl_certification_observation__c,
      b.col_stl_bu_name__c,
      b.col_stl_accion_de_facturacion__c,
      b.col_stl_contrato_de_servicio__c,
      b.col_stl_producto__c,
      b.col_stl_estado__c
    FROM gost.tbl_gost_stl_facturacion b
    WHERE b.col_name = $1
  `;

  return getPool().query<BillingRow>(sql, [ticketId]);
};

/**
 * Fetches the field-change history of the billing record(s) linked to a ticket.
 * TODO: confirm the history table name and column names against the DB.
 */
export const queryBillingHistory = (ticketHistoryId: string): Promise<QueryResult<BillingHistoryRow>> => {
  const sql = `
    SELECT
      h.col_createddate,
      h.col_createdbyname,
      h.col_action 
    FROM gost.tbl_gost_bmcrf_stl_facturacion__history h
    WHERE h.col_parentid = $1
    ORDER BY h.col_createddate DESC
  `;

  return getPool().query<BillingHistoryRow>(sql, [ticketHistoryId]);
};
