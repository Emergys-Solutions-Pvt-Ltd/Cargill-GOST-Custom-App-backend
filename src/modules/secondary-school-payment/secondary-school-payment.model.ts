import type { QueryResult } from "pg";
import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  AttachmentRow,
  AttachmentViewLogRow,
  SecTicketFilters,
  SecTicketOptionFilter,
  SecTicketRow,
  SecTicketSortCol,
  SecTicketSortItem,
  SspDetailRow,
} from "./secondary-school-payment.types.js";

// ─── Table and columns ──────────────────────────────────────────────────────────

const secTicketTable = (): string => `${getConfig().gostSchema}.tbl_gost_stl_pendiente_secundaria`;

/**
 * API name → DB column (data team mapping).
 * Only these fixed names are ever put into SQL text; user values always go in as $1, $2, ...
 */
const COLUMN: Record<SecTicketSortCol, string> = {
  ticketNumber: "col_name",
  broker: "col_bmcrf_secpp_corredor__c",
  beneficiary: "col_bmcrf_secpp_beneficiario__c",
  createdDate: "col_bmcrf_secpp_createddate_clone__c",
  status: "col_bmcrf_sec_estado__c",
  team: "col_bmcrf_sec_equipo__c",
  assignedUser: "col_bmcrf_secpp_usuario_asignado__c",
};

/** "Date of Creation" filter column; the table shows the clone date instead (data team mapping). */
const CREATED_DATE_FILTER_COLUMN = "col_createddate";

/** Columns returned for each row of the landing table. */
const SELECT_COLUMNS = `
  col_id                                AS "id",
  col_name                              AS "ticketNumber",
  col_bmcrf_secpp_corredor__c           AS "broker",
  col_bmcrf_secpp_beneficiario__c       AS "beneficiary",
  col_bmcrf_secpp_createddate_clone__c::text AS "createdDate",
  col_bmcrf_sec_estado__c               AS "status",
  col_bmcrf_sec_equipo__c               AS "team",
  col_bmcrf_secpp_usuario_asignado__c   AS "assignedUser"`;

// ─── Search box ─────────────────────────────────────────────────────────────────

/**
 * Generated tsvector column (GIN-indexed) holding the words of all 7 landing-table columns.
 * Punctuation is turned into spaces in every column, e.g. "PSE-000010" → pse, 000010;
 * "S.A." → s, a; the created date is stored as "2026 11 17".
 */
const SEARCH_VECTOR = "col_pendiente_secundaria_search_vector";

/** True when the search text has at least one letter or digit (otherwise: no search filter). */
const hasSearchText = (text: string | undefined): text is string =>
  !!text && /[\p{L}\p{N}]/u.test(text);

/**
 * A search that is only a date or year-month ("2026-11-10", "2026/11", "2026.11.10"). The vector
 * stores a row's date as the words "2026 11 10", so such a search must match those words in that
 * order (phraseto_tsquery); with plainto_tsquery "2026-11-10" would also find 2026-10-11.
 */
const DATE_SEARCH = "^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$";

/**
 * Whole-word search, same as RBAC and Payment Ticket. The search text gets the same cleanup as
 * the vector (punctuation → spaces), then plainto_tsquery ANDs the words (dates: see DATE_SEARCH): any order, any column,
 * case-insensitive, and operators in user input are ignored.
 */
const searchRule = (placeholder: string): string => {
  const words = `regexp_replace(${placeholder}, '[^[:alnum:]]+', ' ', 'g')`;
  return `${SEARCH_VECTOR} @@ (CASE WHEN ${placeholder} ~ '${DATE_SEARCH}'
    THEN phraseto_tsquery('simple', ${words}) ELSE plainto_tsquery('simple', ${words}) END)`;
};

// ─── WHERE ──────────────────────────────────────────────────────────────────────

/**
 * Builds the WHERE clause from the filter panel and the search box.
 *
 * Returns the SQL text (with $1, $2, ... placeholders) and the values for those placeholders.
 * Every rule is joined with AND. Deleted tickets are always excluded.
 *
 * ignoreFilter: used only by get-filter-options — leaves that one dropdown's own selection out,
 * so e.g. the Team dropdown still lists every team after the user picks one.
 */
export const buildSecTicketWhere = (
  filters: SecTicketFilters,
  ignoreFilter?: SecTicketOptionFilter,
): { where: string; params: unknown[] } => {
  const rules: string[] = ["col_isdeleted IS NOT TRUE"];
  const params: unknown[] = [];

  /** Stores a value and returns its placeholder: first call "$1", second "$2", ... */
  const addParam = (value: unknown): string => {
    params.push(value);
    return `$${params.length}`;
  };

  // Dropdowns (multi-select): the ticket's value must be one of the selected values.
  if (filters.team.length && ignoreFilter !== "team") {
    rules.push(`${COLUMN.team} = ANY(${addParam(filters.team)}::text[])`);
  }
  if (filters.status.length && ignoreFilter !== "status") {
    rules.push(`${COLUMN.status} = ANY(${addParam(filters.status)}::text[])`);
  }
  if (filters.beneficiary.length && ignoreFilter !== "beneficiary") {
    rules.push(`${COLUMN.beneficiary} = ANY(${addParam(filters.beneficiary)}::text[])`);
  }

  // Date of Creation range. col_createddate has a time, so "to" includes that whole day
  // (anything before the start of the next day).
  if (filters.createdDateFrom) {
    rules.push(`${CREATED_DATE_FILTER_COLUMN} >= ${addParam(filters.createdDateFrom)}::date`);
  }
  if (filters.createdDateTo) {
    rules.push(`${CREATED_DATE_FILTER_COLUMN} < ${addParam(filters.createdDateTo)}::date + 1`);
  }

  // Search box: every word must be a whole word of some column (case-insensitive).
  if (hasSearchText(filters.globalSearch)) {
    rules.push(searchRule(addParam(filters.globalSearch)));
  }

  return { where: `WHERE ${rules.join(" AND ")}`, params };
};

// ─── ORDER BY ───────────────────────────────────────────────────────────────────

const DEFAULT_SORT: SecTicketSortItem[] = [{ col: "createdDate", dir: "desc" }];

/**
 * Builds the ORDER BY clause. No sort chosen → newest first.
 * Empty values go last. col_id is always added at the end so rows with equal values keep
 * the same order on every request (no ticket repeated or skipped between pages).
 */
const buildOrderBy = (sort: SecTicketSortItem[]): string => {
  const sortItems = sort.length ? sort : DEFAULT_SORT;
  const columns = sortItems.map(({ col, dir }) => {
    const direction = dir === "asc" ? "ASC" : "DESC";
    return `${COLUMN[col]} ${direction} NULLS LAST`;
  });
  return `ORDER BY ${columns.join(", ")}, col_id ASC`;
};

// ─── Queries ────────────────────────────────────────────────────────────────────

/** get-data: one page of tickets, plus how many tickets match in total. */
export const getSecTicketsModel = async (
  filters: SecTicketFilters,
  sort: SecTicketSortItem[],
  page: number,
  pageSize: number,
): Promise<{ rows: SecTicketRow[]; total: number }> => {
  const { where, params } = buildSecTicketWhere(filters);
  const offset = (page - 1) * pageSize;

  // LIMIT and OFFSET take the next two placeholder numbers after the filter values.
  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;

  const rowsQuery = `
    SELECT ${SELECT_COLUMNS}
    FROM   ${secTicketTable()}
    ${where}
    ${buildOrderBy(sort)}
    LIMIT  ${limitPlaceholder} OFFSET ${offsetPlaceholder}`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM   ${secTicketTable()}
    ${where}`;

  // Both run at the same time, so the response waits only for the slower one.
  const [rowsResult, countResult] = await Promise.all([
    getPool().query<SecTicketRow>(rowsQuery, [...params, pageSize, offset]),
    getPool().query<{ total: string }>(countQuery, params),
  ]);

  return { rows: rowsResult.rows, total: Number(countResult.rows[0]!.total) };
};

/**
 * get-filter-options: the distinct non-empty values of one dropdown (A–Z), narrowed by every
 * other active filter and the search box, but not by the dropdown's own selection.
 */
export const getSecTicketDistinctModel = async (
  dropdown: SecTicketOptionFilter,
  filters: SecTicketFilters,
): Promise<string[]> => {
  const column = COLUMN[dropdown];
  const { where, params } = buildSecTicketWhere(filters, dropdown);

  const query = `
    SELECT DISTINCT ${column} AS value
    FROM   ${secTicketTable()}
    ${where} AND NULLIF(TRIM(${column}), '') IS NOT NULL
    ORDER  BY value`;

  const result = await getPool().query<{ value: string }>(query, params);
  return result.rows.map((r) => r.value);
};

// ─── Ticket details ──────────────────────────────────────────────────────────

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
t.col_approver_comments AS "Approve Comment",
t.col_bmcrf_secpp_last_assigned_control_user__c AS "Last Control User",
t.col_bmcrf_sec_last_paying_user__c AS "Last Paid User"

    FROM ${gostSchema()}.tbl_gost_stl_pendiente_secundaria t
    WHERE t.col_id = $1
      AND COALESCE(t.col_isdeleted, false) = false
    LIMIT 1
  `;

  return getPool().query<SspDetailRow>(sql, [ticketId]);
};

/**
 * Non-deleted attachments of one ticket (tbl_gost_attachment.col_parentid = ticket id), newest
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
       AND  col_isdeleted IS NOT TRUE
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
    WHERE s.col_secpen_bmcrf_stl_payment_sec__c  = $1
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
    WHERE s.col_secpen_bmcrf_stl_payment_sec__c = $1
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
