import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  SecTicketFilters,
  SecTicketOptionFilter,
  SecTicketRow,
  SecTicketSortCol,
  SecTicketSortItem,
} from "./secondary-school-payment-ticket.types.js";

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
  createdDate: "col_createddate",
  status: "col_bmcrf_sec_estado__c",
  team: "col_bmcrf_sec_equipo__c",
  assignedUser: "col_bmcrf_secpp_usuario_asignado__c",
};

/** Columns returned for each row of the landing table. */
const SELECT_COLUMNS = `
  col_id                                AS "id",
  col_name                              AS "ticketNumber",
  col_bmcrf_secpp_corredor__c           AS "broker",
  col_bmcrf_secpp_beneficiario__c       AS "beneficiary",
  col_createddate                       AS "createdDate",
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
const hasSearchText = (text: string | undefined): text is string => !!text && /[\p{L}\p{N}]/u.test(text);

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
    rules.push(`${COLUMN.createdDate} >= ${addParam(filters.createdDateFrom)}::date`);
  }
  if (filters.createdDateTo) {
    rules.push(`${COLUMN.createdDate} < ${addParam(filters.createdDateTo)}::date + 1`);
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
