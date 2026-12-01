import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  AfPaymentHistoryEntry,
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
