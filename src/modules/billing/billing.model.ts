import type { QueryResult } from "pg";
import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  BillingFilters,
  BillingHistoryRow,
  BillingListRow,
  BillingOptionFilter,
  BillingRow,
  BillingSortCol,
  BillingSortItem,
} from "./billing.types.js";

const billingTable = (): string => `${getConfig().gostSchema}.tbl_gost_stl_facturacion`;

/**
 * API name → DB column (data team mapping).
 * Only these fixed names are ever put into SQL text; user values always go in as $1, $2, ...
 */
const COLUMN: Record<BillingSortCol, string> = {
  ticketNumber: "col_name",
  customer: "col_stl_farmer_name__c",
  stockpiling: "col_stl_acopio__c",
  billingAction: "col_stl_accion_de_facturacion__c",
  team: "col_ownerid",
  assignedUser: "col_stl_assigned_user__c",
  status: "col_stl_estado__c",
  createdDate: "col_createddate",
};

/** Dropdown filter → DB column. */
const FILTER_COLUMN: Record<BillingOptionFilter, string> = {
  team: COLUMN.team,
  status: COLUMN.status,
  client: COLUMN.customer,
};

/** Dropdowns in filter-panel order. */
const DROPDOWNS: BillingOptionFilter[] = ["team", "status", "client"];

/** Columns returned for each row of the landing table. */
const SELECT_COLUMNS = `
  col_id                              AS "id",
  col_name                            AS "ticketNumber",
  col_stl_farmer_name__c              AS "customer",
  col_stl_acopio__c                   AS "stockpiling",
  col_stl_accion_de_facturacion__c    AS "billingAction",
  col_ownerid                         AS "team",
  col_stl_assigned_user__c            AS "assignedUser",
  col_stl_estado__c                   AS "status",
  col_createddate                     AS "createdDate"`;

/**
 * Generated tsvector column (GIN-indexed) holding the words of all 8 landing-table columns.
 * Punctuation is turned into spaces in every column, e.g. "FAC-000001" → fac, 000001;
 * "S.A." → s, a; the creation date is stored as "2026 10 03".
 */
const SEARCH_VECTOR = "col_facturacion_search_vector";

/** True when the search text has at least one letter or digit (otherwise: no search filter). */
const hasSearchText = (text: string | undefined): text is string => !!text && /[\p{L}\p{N}]/u.test(text);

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
 * Every rule is joined with AND. No rules → empty string (no WHERE clause).
 *
 * ignoreFilter: used only by get-filter-options — leaves that one dropdown's own selection out,
 * so e.g. the Status dropdown still lists every status after the user picks one.
 */
export const buildBillingWhere = (
  filters: BillingFilters,
  ignoreFilter?: BillingOptionFilter,
): { where: string; params: unknown[] } => {
  const rules: string[] = [];
  const params: unknown[] = [];

  /** Stores a value and returns its placeholder: first call "$1", second "$2", ... */
  const addParam = (value: unknown): string => {
    params.push(value);
    return `$${params.length}`;
  };

  // Dropdowns (multi-select): the ticket's value must be one of the selected values.
  for (const dropdown of DROPDOWNS) {
    if (filters[dropdown].length && ignoreFilter !== dropdown) {
      rules.push(`${FILTER_COLUMN[dropdown]} = ANY(${addParam(filters[dropdown])}::text[])`);
    }
  }

  // Creation date range. col_createddate is a timestamp, so "to" takes everything before the next day.
  if (filters.createdDateFrom) {
    rules.push(`${COLUMN.createdDate} >= ${addParam(filters.createdDateFrom)}::date`);
  }
  if (filters.createdDateTo) {
    rules.push(`${COLUMN.createdDate} < ${addParam(filters.createdDateTo)}::date + 1`);
  }

  // Search box: every word must be a whole word of some column (case-insensitive).
  if (hasSearchText(filters.globalSearch)) {
    rules.push(searchRule(addParam(filters.globalSearch)));
  }

  return { where: rules.length ? `WHERE ${rules.join(" AND ")}` : "", params };
};

const DEFAULT_SORT: BillingSortItem[] = [{ col: "createdDate", dir: "desc" }];

/**
 * Builds the ORDER BY clause. No sort chosen → newest first.
 * Empty values go last. col_id is always added at the end so rows with equal values keep
 * the same order on every request (no ticket repeated or skipped between pages).
 */
const buildOrderBy = (sort: BillingSortItem[]): string => {
  const sortItems = sort.length ? sort : DEFAULT_SORT;
  const columns = sortItems.map(({ col, dir }) => {
    const direction = dir === "asc" ? "ASC" : "DESC";
    return `${COLUMN[col]} ${direction} NULLS LAST`;
  });
  return `ORDER BY ${columns.join(", ")}, col_id ASC`;
};

/** get-data: one page of tickets, plus how many tickets match in total. */
export const getBillingListModel = async (
  filters: BillingFilters,
  sort: BillingSortItem[],
  page: number,
  pageSize: number,
): Promise<{ rows: BillingListRow[]; total: number }> => {
  const { where, params } = buildBillingWhere(filters);
  const offset = (page - 1) * pageSize;

  // LIMIT and OFFSET take the next two placeholder numbers after the filter values.
  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;

  const rowsQuery = `
    SELECT ${SELECT_COLUMNS}
    FROM   ${billingTable()}
    ${where}
    ${buildOrderBy(sort)}
    LIMIT  ${limitPlaceholder} OFFSET ${offsetPlaceholder}`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM   ${billingTable()}
    ${where}`;

  // Both run at the same time, so the response waits only for the slower one.
  const [rowsResult, countResult] = await Promise.all([
    getPool().query<BillingListRow>(rowsQuery, [...params, pageSize, offset]),
    getPool().query<{ total: string }>(countQuery, params),
  ]);

  return { rows: rowsResult.rows, total: Number(countResult.rows[0]!.total) };
};

/**
 * get-filter-options: the distinct non-empty values of one dropdown (A–Z), narrowed by every
 * other active filter and the search box, but not by the dropdown's own selection.
 */
export const getBillingDistinctModel = async (
  dropdown: BillingOptionFilter,
  filters: BillingFilters,
): Promise<string[]> => {
  const column = FILTER_COLUMN[dropdown];
  const { where, params } = buildBillingWhere(filters, dropdown);

  const query = `
    SELECT DISTINCT ${column} AS value
    FROM   ${billingTable()}
    ${where ? `${where} AND` : "WHERE"} NULLIF(TRIM(${column}), '') IS NOT NULL
    ORDER  BY value`;

  const result = await getPool().query<{ value: string }>(query, params);
  return result.rows.map((r) => r.value);
};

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
