import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  BillingFilters,
  BillingListRow,
  BillingOptionFilter,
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
 * Whole-word search, same as the other landing pages. The search text gets the same cleanup as
 * the vector (punctuation → spaces), then plainto_tsquery ANDs the words: any order, any column,
 * case-insensitive, and operators in user input are ignored.
 */
const searchRule = (placeholder: string): string =>
  `${SEARCH_VECTOR} @@ plainto_tsquery('simple', regexp_replace(${placeholder}, '[^[:alnum:]]+', ' ', 'g'))`;

/**
 * Builds the WHERE clause from the filter panel and the search box.
 *
 * Returns the SQL text (with $1, $2, ... placeholders) and the values for those placeholders.
 * Every rule is joined with AND. Deleted tickets are always excluded.
 *
 * ignoreFilter: used only by get-filter-options — leaves that one dropdown's own selection out,
 * so e.g. the Status dropdown still lists every status after the user picks one.
 */
export const buildBillingWhere = (
  filters: BillingFilters,
  ignoreFilter?: BillingOptionFilter,
): { where: string; params: unknown[] } => {
  const rules: string[] = ["col_isdeleted IS NOT TRUE"];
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

  return { where: `WHERE ${rules.join(" AND ")}`, params };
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
    ${where} AND NULLIF(TRIM(${column}), '') IS NOT NULL
    ORDER  BY value`;

  const result = await getPool().query<{ value: string }>(query, params);
  return result.rows.map((r) => r.value);
};
