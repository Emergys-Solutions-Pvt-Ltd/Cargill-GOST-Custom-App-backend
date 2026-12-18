import type { QueryResult } from "pg";
import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  LsgAttachment,
  LsgDetailRow,
  LsgFarmerBankAccountsRow,
  LsgFilters,
  LsgHistoryRow,
  LsgListRow,
  LsgOptionFilter,
  LsgSortCol,
  LsgSortItem,
  LsgStockpilingRow,
} from "./lsg.types.js";

const lsgTable = (): string => `${getConfig().gostSchema}.tbl_gost_stl_lsg`;

/**
 * API name → DB column (data team mapping).
 * Only these fixed names are ever put into SQL text; user values always go in as $1, $2, ...
 */
const COLUMN: Record<LsgSortCol, string> = {
  ticketNumber: "col_name",
  customer: "col_bmcrf_farmer_name__c",
  team: "col_ownerid",
  assignedUser: "col_bmcrf_assigned_user__c",
  status: "col_bmcrf_estado__c",
  createdDate: "col_bmcrf_createddate_clone__c",
};

/** Dropdown filter → DB column. */
const FILTER_COLUMN: Record<LsgOptionFilter, string> = {
  team: COLUMN.team,
  status: COLUMN.status,
  client: COLUMN.customer,
};

/** Columns returned for each row of the landing table. */
const SELECT_COLUMNS = `
  col_id                                AS "id",
  col_name                              AS "ticketNumber",
  col_bmcrf_farmer_name__c              AS "customer",
  col_ownerid                           AS "team",
  col_bmcrf_assigned_user__c            AS "assignedUser",
  col_bmcrf_estado__c                   AS "status",
  col_bmcrf_createddate_clone__c::text  AS "createdDate"`;

/**
 * Generated tsvector column (GIN-indexed) holding the words of all 6 landing-table columns.
 * Punctuation is turned into spaces in every column, e.g. "LSG-000001" → lsg, 000001;
 * "S.A." → s, a; the creation date is stored as "2026 10 03".
 */
const SEARCH_VECTOR = "col_lsg_search_vector";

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
 * Whole-word search, same as the other landing pages. The search text gets the same cleanup as
 * the vector (punctuation → spaces), then plainto_tsquery ANDs the words (dates: see DATE_SEARCH): any order, any column,
 * case-insensitive, and operators in user input are ignored.
 */
const searchRule = (placeholder: string): string => {
  const words = `regexp_replace(${placeholder}, '[^[:alnum:]]+', ' ', 'g')`;
  return `${SEARCH_VECTOR} @@ (CASE WHEN ${placeholder} ~ '${DATE_SEARCH}'
    THEN phraseto_tsquery('simple', ${words}) ELSE plainto_tsquery('simple', ${words}) END)`;
};

/**
 * Builds the WHERE clause from the filter panel and the search box.
 *
 * Returns the SQL text (with $1, $2, ... placeholders) and the values for those placeholders.
 * Every rule is joined with AND. Deleted tickets are always excluded.
 *
 * ignoreFilter: used only by get-filter-options — leaves that one dropdown's own selection out,
 * so e.g. the Status dropdown still lists every status after the user picks one.
 */
export const buildLsgWhere = (
  filters: LsgFilters,
  ignoreFilter?: LsgOptionFilter,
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
    rules.push(`${FILTER_COLUMN.team} = ANY(${addParam(filters.team)}::text[])`);
  }
  if (filters.status.length && ignoreFilter !== "status") {
    rules.push(`${FILTER_COLUMN.status} = ANY(${addParam(filters.status)}::text[])`);
  }
  if (filters.client.length && ignoreFilter !== "client") {
    rules.push(`${FILTER_COLUMN.client} = ANY(${addParam(filters.client)}::text[])`);
  }

  // Creation date range (both ends included; the column is a date).
  if (filters.createdDateFrom) {
    rules.push(`${COLUMN.createdDate} >= ${addParam(filters.createdDateFrom)}::date`);
  }
  if (filters.createdDateTo) {
    rules.push(`${COLUMN.createdDate} <= ${addParam(filters.createdDateTo)}::date`);
  }

  // Search box: every word must be a whole word of some column (case-insensitive).
  if (hasSearchText(filters.globalSearch)) {
    rules.push(searchRule(addParam(filters.globalSearch)));
  }

  return { where: `WHERE ${rules.join(" AND ")}`, params };
};

const DEFAULT_SORT: LsgSortItem[] = [{ col: "createdDate", dir: "desc" }];

/**
 * Builds the ORDER BY clause. No sort chosen → newest first.
 * Empty values go last. col_id is always added at the end so rows with equal values keep
 * the same order on every request (no ticket repeated or skipped between pages).
 */
const buildOrderBy = (sort: LsgSortItem[]): string => {
  const sortItems = sort.length ? sort : DEFAULT_SORT;
  const columns = sortItems.map(({ col, dir }) => {
    const direction = dir === "asc" ? "ASC" : "DESC";
    return `${COLUMN[col]} ${direction} NULLS LAST`;
  });
  return `ORDER BY ${columns.join(", ")}, col_id ASC`;
};

/** get-data: one page of tickets, plus how many tickets match in total. */
export const getLsgListModel = async (
  filters: LsgFilters,
  sort: LsgSortItem[],
  page: number,
  pageSize: number,
): Promise<{ rows: LsgListRow[]; total: number }> => {
  const { where, params } = buildLsgWhere(filters);
  const offset = (page - 1) * pageSize;

  // LIMIT and OFFSET take the next two placeholder numbers after the filter values.
  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;

  const rowsQuery = `
    SELECT ${SELECT_COLUMNS}
    FROM   ${lsgTable()}
    ${where}
    ${buildOrderBy(sort)}
    LIMIT  ${limitPlaceholder} OFFSET ${offsetPlaceholder}`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM   ${lsgTable()}
    ${where}`;

  // Both run at the same time, so the response waits only for the slower one.
  const [rowsResult, countResult] = await Promise.all([
    getPool().query<LsgListRow>(rowsQuery, [...params, pageSize, offset]),
    getPool().query<{ total: string }>(countQuery, params),
  ]);

  return { rows: rowsResult.rows, total: Number(countResult.rows[0]!.total) };
};

/**
 * get-filter-options: the distinct non-empty values of one dropdown (A–Z), narrowed by every
 * other active filter and the search box, but not by the dropdown's own selection.
 */
export const getLsgDistinctModel = async (
  dropdown: LsgOptionFilter,
  filters: LsgFilters,
): Promise<string[]> => {
  const column = FILTER_COLUMN[dropdown];
  const { where, params } = buildLsgWhere(filters, dropdown);

  const query = `
    SELECT DISTINCT ${column} AS value
    FROM   ${lsgTable()}
    ${where} AND NULLIF(TRIM(${column}), '') IS NOT NULL
    ORDER  BY value`;

  const result = await getPool().query<{ value: string }>(query, params);
  return result.rows.map((r) => r.value);
};

/**
 * Fetches the LSG whose col_id equals ticketId (e.g. "DEMOLSG00000000001"); exact match only.
 * Attachments come from getAttachmentsModel.
 */
export const queryLsgDetail = (ticketId: string): Promise<QueryResult<LsgDetailRow>> => {
  const sql = `
    SELECT
      json_build_object(
        'lsgId',                        l.col_id,
        'Ticket Number',                  l.col_name,
        'Assigned Equipment',             l.col_ownerid,
        'Client',                         l.col_bmcrf_cliente_farmer_name,
        'BU Name',                        l.col_bmcrf_bu_name__c,
        'AB Number',                      l.col_bmcrf_cliente_name,
        'Creation Date',                  to_char(l.col_bmcrf_createddate_clone__c, 'YYYY-MM-DD'),
        'Broker Name',                    l.col_bmcrf_corredor__c,
        'Country Station',                l.col_bmcrf_bu_country_station__c,
        'Assigned User',                  l.col_bmcrf_assigned_user__c,
        'Status',                         l.col_bmcrf_estado__c,
        'BU Observation',                 l.col_bmcrf_bu_observation__c,
        'Certification Observation',      l.col_bmcrf_certification_observation__c,
        'Settlement Observation',         l.col_bmcrf_settlement_observation__c,
        'Payment Observation',            l.col_bmcrf_payment_observation__c,
        'Settlement Control Observation', l.col_bmcrf_settlement_control_observation__c,
        'Payment Control Observation',    l.col_bmcrf_payment_control_observation__c
      ) AS "lsgDetails"
    FROM ${getConfig().gostSchema}.tbl_gost_stl_lsg l
    WHERE l.col_id = $1;
  `;
  return getPool().query<LsgDetailRow>(sql, [ticketId]);
};

/** Non-deleted attachments of one LSG (tbl_gost_attachment.col_parentid = LSG col_id), newest first. */
export const getAttachmentsModel = async (ticketId: string): Promise<LsgAttachment[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<LsgAttachment>(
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

/** Fetches the field-change history of a single LSG record, newest first. */
export const queryLsgHistory = (lsgId: string): Promise<QueryResult<LsgHistoryRow>> => {
  const sql = `
    SELECT
      h.col_historyid     AS "historyId",
      h.col_action        AS "action",
      h.col_createdbyname AS "createdByName",
      h.col_createddate   AS "createdDate"
    FROM ${getConfig().gostSchema}.tbl_gost_bmcrf_stl_lsg__history h
    WHERE h.col_parentid = $1
    ORDER BY h.col_createddate DESC, h.col_seq DESC;
  `;
  return getPool().query<LsgHistoryRow>(sql, [lsgId]);
};

/**
 * Fetches one page of stockpiling lines (gost.tbl_gost_stl_lsg_line) for an LSG,
 * ordered by line name. `attached` is true when the line has at least one attachment.
 */
export const queryLsgStockpiling = (
  lsgId: string,
  pageSize: number,
  offset: number,
): Promise<QueryResult<LsgStockpilingRow>> => {
  const sql = `
    SELECT
      ll.col_id                            AS "lineId",
      ll.col_name                          AS "lineNumber",
      ll.col_bmcrf_acopio__c               AS "Stockpiling",
      ll.col_bmcrf_consignatario__c        AS "Consignee",
      ll.col_nro_de_documento__c           AS "Document Number",
      ll.col_bmcrf_tipo_de_carga__c        AS "Load Type",
      ll.col_accion_de_pago_liquidacion__c AS "Payment/Settlement Action"
    FROM ${getConfig().gostSchema}.tbl_gost_stl_lsg_line ll
    WHERE ll.col_bmcrf_stl_lsg__c = $1
    ORDER BY ll.col_name, ll.col_id
    LIMIT $2 OFFSET $3;
  `;
  return getPool().query<LsgStockpilingRow>(sql, [lsgId, pageSize, offset]);
};

/** Counts the stockpiling lines of an LSG (for pagination). */
export const countLsgStockpiling = (lsgId: string): Promise<QueryResult<{ total: string }>> => {
  const sql = `
    SELECT COUNT(*) AS total
    FROM ${getConfig().gostSchema}.tbl_gost_stl_lsg_line ll
    WHERE ll.col_bmcrf_stl_lsg__c = $1;
  `;
  return getPool().query<{ total: string }>(sql, [lsgId]);
};

/**
 * Fetches the Farmer Bank Accounts of the LSG whose col_id equals ticketId
 * (the lsgId returned by get-lsg-details). Deleted LSGs are excluded.
 */
export const queryLsgFarmerBankAccounts = (
  ticketId: string,
): Promise<QueryResult<LsgFarmerBankAccountsRow>> => {
  const sql = `
    SELECT
      l.col_bmcrf_bank_account_1__c           AS "Bank Account 1",
      l.col_bmcrf_cantidad_1__c               AS "Quantity 1",
      l.col_bmcrf_payment_detail_1__c::text   AS "Payment Detail 1",
      l.col_bmcrf_bank_account_2__c           AS "Bank Account 2",
      l.col_bmcrf_cantidad_2__c               AS "Quantity 2",
      l.col_bmcrf_payment_detail_2__c::text   AS "Payment Detail 2",
      l.col_bmcrf_bank_account_3__c           AS "Bank Account 3",
      l.col_bmcrf_cantidad_3__c               AS "Quantity 3",
      l.col_bmcrf_payment_detail_3__c::text   AS "Payment Detail 3",
      l.col_bmcrf_bank_account_4__c           AS "Bank Account 4",
      l.col_bmcrf_cantidad_4__c               AS "Quantity 4",
      l.col_bmcrf_payment_detail_4__c::text   AS "Payment Detail 4",
      l.col_bmcrf_bank_account_5__c           AS "Bank Account 5",
      l.col_bmcrf_cantidad_5__c               AS "Quantity 5",
      l.col_bmcrf_payment_detail_5__c::text   AS "Payment Detail 5",
      l.col_bmcrf_bank_account_6__c           AS "Bank Account 6",
      l.col_bmcrf_cantidad_6__c               AS "Quantity 6",
      l.col_bmcrf_payment_detail_6__c::text   AS "Payment Detail 6",
      l.col_bmcrf_bank_account_7__c           AS "Bank Account 7",
      l.col_bmcrf_cantidad_7__c               AS "Quantity 7",
      l.col_bmcrf_payment_detail_7__c::text   AS "Payment Detail 7",
      l.col_bmcrf_bank_account_8__c           AS "Bank Account 8",
      l.col_bmcrf_cantidad_8__c               AS "Quantity 8",
      l.col_bmcrf_payment_detail_8__c::text   AS "Payment Detail 8",
      l.col_bmcrf_bank_account_9__c           AS "Bank Account 9",
      l.col_bmcrf_cantidad_9__c               AS "Quantity 9",
      l.col_bmcrf_payment_detail_9__c::text   AS "Payment Detail 9",
      l.col_bmcrf_bank_account_10__c          AS "Bank Account 10",
      l.col_bmcrf_cantidad_10__c              AS "Quantity 10",
      l.col_bmcrf_payment_detail_10__c::text  AS "Payment Detail 10",
      l.col_bmcrf_bank_account_11__c          AS "Bank Account 11",
      l.col_bmcrf_cantidad_11__c              AS "Quantity 11",
      l.col_bmcrf_payment_detail_11__c::text  AS "Payment Detail 11",
      l.col_bmcrf_bank_account_12__c          AS "Bank Account 12",
      l.col_bmcrf_cantidad_12__c              AS "Quantity 12",
      l.col_bmcrf_payment_detail_12__c::text  AS "Payment Detail 12",
      l.col_bmcrf_bank_account_13__c          AS "Bank Account 13",
      l.col_bmcrf_cantidad_13__c              AS "Quantity 13",
      l.col_bmcrf_payment_detail_13__c::text  AS "Payment Detail 13",
      l.col_bmcrf_bank_account_14__c          AS "Bank Account 14",
      l.col_bmcrf_cantidad_14__c              AS "Quantity 14",
      l.col_bmcrf_payment_detail_14__c::text  AS "Payment Detail 14",
      l.col_bmcrf_bank_account_15__c          AS "Bank Account 15",
      l.col_bmcrf_cantidad_15__c              AS "Quantity 15",
      l.col_bmcrf_payment_detail_15__c::text  AS "Payment Detail 15"
    FROM ${getConfig().gostSchema}.tbl_gost_stl_lsg l
    WHERE l.col_id = $1
      AND l.col_isdeleted IS NOT TRUE;
  `;
  return getPool().query<LsgFarmerBankAccountsRow>(sql, [ticketId]);
};
