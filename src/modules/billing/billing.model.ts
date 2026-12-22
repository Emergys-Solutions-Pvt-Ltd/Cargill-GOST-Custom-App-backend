import type { QueryResult } from "pg";
import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type { BillingHistoryRow, BillingRow } from "./billing.types.js";

const billingTable = (): string => `${getConfig().gostSchema}.tbl_gost_stl_facturacion`;

/** Fetches billing details for a ticket. */
export const queryTicketBillingDetails = (ticketId: string): Promise<QueryResult<BillingRow>> => {
  const sql = `
    SELECT
      b.col_id AS "Id",
      b.col_name AS "Ticket Number",
      b.col_stl_farmer_name__c AS "Client",
      b.col_createddate AS "Creation Date",
      b.col_stl_acopio__c AS "Collection",
      b.col_stl_cosecha__c AS "Harvest",
      b.col_stl_assigned_user__c AS "Assigned User",
      b.col_stl_certification_observation__c AS "Certification Observation",
      b.col_ownerid AS "Assigned Equipment",
      b.col_stl_bu_name__c AS "BU Name",
      b.col_stl_accion_de_facturacion__c AS "Billing Action",
      b.col_stl_contrato_de_servicio__c AS "Service Contract",
      b.col_stl_producto__c AS "Product",
      b.col_stl_estado__c AS "Status"
    FROM ${billingTable()} b
    WHERE b.col_id = $1;
  `;

  return getPool().query<BillingRow>(sql, [ticketId]);
};

/** Fetches the field-change history of a billing ticket, newest first. */
export const queryBillingHistory = (ticketHistoryId: string): Promise<QueryResult<BillingHistoryRow>> => {
  const sql = `
    SELECT
      h.col_createddate AS "Creation Date",
      h.col_createdbyname AS "Created By",
      h.col_action AS "Action"
    FROM ${getConfig().gostSchema}.tbl_gost_bmcrf_stl_facturacion__history h
    WHERE h.col_parentid = $1
    ORDER BY h.col_createddate DESC
  `;

  return getPool().query<BillingHistoryRow>(sql, [ticketHistoryId]);
};
