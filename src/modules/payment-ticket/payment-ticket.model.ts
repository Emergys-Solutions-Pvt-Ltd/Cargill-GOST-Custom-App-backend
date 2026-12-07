import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  PaymentTicketFilters,
  PaymentTicketOptionFilter,
  PaymentTicketRow,
  PaymentTicketSortCol,
  PaymentTicketSortItem,
} from "./payment-ticket.types.js";

// ─── Table and columns ──────────────────────────────────────────────────────────

const paymentTicketTable = (): string => `${getConfig().gostSchema}.tbl_gost_stl_payment_ticket`;

/**
 * API name → DB column (data team mapping).
 * Only these fixed names are ever put into SQL text; user values always go in as $1, $2, ...
 */
const COLUMN: Record<PaymentTicketSortCol, string> = {
  ticketNumber: "col_bmcrf_ticket_number__c",
  client: "col_bmcrf_client_name__c",
  countryStation: "col_bmcrf_bu_country_station__c",
  paymentPriority: "col_bmcrf_payment_priority__c",
  team: "col_bmcrf_team__c",
  assignedUser: "col_bmcrf_assigned_user__c",
  status: "col_bmcrf_status__c",
  createdDate: "col_bmcrf_createddateclone__c",
};

/** Columns returned for each row of the landing table. */
const SELECT_COLUMNS = `
  col_id                                AS "id",
  col_bmcrf_ticket_number__c            AS "ticketNumber",
  col_bmcrf_client_name__c              AS "client",
  col_bmcrf_bu_country_station__c       AS "countryStation",
  col_bmcrf_payment_priority__c         AS "paymentPriority",
  col_bmcrf_team__c                     AS "team",
  col_bmcrf_assigned_user__c            AS "assignedUser",
  col_bmcrf_status__c                   AS "status",
  col_bmcrf_createddateclone__c::text   AS "createdDate"`;

// ─── Search box ─────────────────────────────────────────────────────────────────

/**
 * Generated tsvector column (GIN-indexed, data team DDL) holding the words of all 8 landing-table
 * columns. Punctuation is turned into spaces in every column, e.g. "PTK-000001" → ptk, 000001;
 * "S.A." → s, a; the created date is stored as "2026 10 02".
 */
const SEARCH_VECTOR = "col_payment_ticket_search_vector";

/** True when the search text has at least one letter or digit (otherwise: no search filter). */
const hasSearchText = (text: string | undefined): text is string => !!text && /[\p{L}\p{N}]/u.test(text);

/**
 * Whole-word search, same as RBAC. The search text gets the same cleanup as the vector
 * (punctuation → spaces), then plainto_tsquery ANDs the words: any order, any column,
 * case-insensitive, and operators in user input are ignored.
 */
const searchRule = (placeholder: string): string =>
  `${SEARCH_VECTOR} @@ plainto_tsquery('simple', regexp_replace(${placeholder}, '[^[:alnum:]]+', ' ', 'g'))`;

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
export const buildPaymentTicketWhere = (
  filters: PaymentTicketFilters,
  ignoreFilter?: PaymentTicketOptionFilter,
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
  if (filters.client.length && ignoreFilter !== "client") {
    rules.push(`${COLUMN.client} = ANY(${addParam(filters.client)}::text[])`);
  }

  // Created date range (both ends included).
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

// ─── ORDER BY ───────────────────────────────────────────────────────────────────

const DEFAULT_SORT: PaymentTicketSortItem[] = [{ col: "createdDate", dir: "desc" }];

/**
 * Builds the ORDER BY clause. No sort chosen → newest first.
 * Empty values go last. col_id is always added at the end so rows with equal values keep
 * the same order on every request (no ticket repeated or skipped between pages).
 */
const buildOrderBy = (sort: PaymentTicketSortItem[]): string => {
  const sortItems = sort.length ? sort : DEFAULT_SORT;
  const columns = sortItems.map(({ col, dir }) => {
    const direction = dir === "asc" ? "ASC" : "DESC";
    return `${COLUMN[col]} ${direction} NULLS LAST`;
  });
  return `ORDER BY ${columns.join(", ")}, col_id ASC`;
};

// ─── Queries ────────────────────────────────────────────────────────────────────

/** get-data: one page of tickets, plus how many tickets match in total. */
export const getPaymentTicketsModel = async (
  filters: PaymentTicketFilters,
  sort: PaymentTicketSortItem[],
  page: number,
  pageSize: number,
): Promise<{ rows: PaymentTicketRow[]; total: number }> => {
  const { where, params } = buildPaymentTicketWhere(filters);
  const offset = (page - 1) * pageSize;

  // LIMIT and OFFSET take the next two placeholder numbers after the filter values.
  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;

  const rowsQuery = `
    SELECT ${SELECT_COLUMNS}
    FROM   ${paymentTicketTable()}
    ${where}
    ${buildOrderBy(sort)}
    LIMIT  ${limitPlaceholder} OFFSET ${offsetPlaceholder}`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM   ${paymentTicketTable()}
    ${where}`;

  // Both run at the same time, so the response waits only for the slower one.
  const [rowsResult, countResult] = await Promise.all([
    getPool().query<PaymentTicketRow>(rowsQuery, [...params, pageSize, offset]),
    getPool().query<{ total: string }>(countQuery, params),
  ]);

  return { rows: rowsResult.rows, total: Number(countResult.rows[0]!.total) };
};

/**
 * get-filter-options: the distinct non-empty values of one dropdown (A–Z), narrowed by every
 * other active filter and the search box, but not by the dropdown's own selection.
 */
export const getPaymentTicketDistinctModel = async (
  dropdown: PaymentTicketOptionFilter,
  filters: PaymentTicketFilters,
): Promise<string[]> => {
  const column = COLUMN[dropdown];
  const { where, params } = buildPaymentTicketWhere(filters, dropdown);

  const query = `
    SELECT DISTINCT ${column} AS value
    FROM   ${paymentTicketTable()}
    ${where} AND NULLIF(TRIM(${column}), '') IS NOT NULL
    ORDER  BY value`;

  const result = await getPool().query<{ value: string }>(query, params);
  return result.rows.map((r) => r.value);
};
