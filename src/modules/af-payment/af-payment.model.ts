import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  AfPaymentAttachmentDetail,
  AfPaymentFilters,
  AfPaymentListRow,
  AfPaymentOptionFilter,
  AfPaymentSortCol,
  AfPaymentSortItem,
  AfPaymentBankAccountDetail,
  AfPaymentHistoryEntry,
  AfPaymentStockpilingRow,
  GetAfPaymentBankAccountDetailsResult,
  GetAfPaymentStockpilingDetailsBody,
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
            col_bmcrf_cliente_farmer_name         AS "client",
            col_bmcrf_bu_name__c                  AS "buName",
            col_bmcrf_cliente_name                  AS "abNumber",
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
 * "Attachment" section of one AF payment: tbl_gost_attachment rows whose col_parentid is the
 * ticket, newest first. Deleted files are skipped.
 */
export const getAfPaymentAttachmentsModel = async (
  ticketId: string,
): Promise<AfPaymentAttachmentDetail[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AfPaymentAttachmentDetail>(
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

/**
 * "Stockpiling Details" table of one AF payment: tbl_gost_stl_pago_af_line rows whose lookup
 * col_bmcrf_stl_pago_af__c points to the AF payment. Oldest first; col_id keeps pages stable.
 */
export const getAfPaymentStockpilingDetailsModel = async ({
  ticketId,
  page,
  pageSize,
}: GetAfPaymentStockpilingDetailsBody): Promise<{
  rows: AfPaymentStockpilingRow[];
  totalItems: number;
}> => {
  const { gostSchema } = getConfig();
  const where = `FROM ${gostSchema}.tbl_gost_stl_pago_af_line WHERE col_bmcrf_stl_pago_af__c = $1`;

  const [rowsResult, countResult] = await Promise.all([
    getPool().query<AfPaymentStockpilingRow>(
      `SELECT col_id                              AS "lineId",
              col_bmcrf_acopio__c                 AS "stockpiling",
              col_bmcrf_nro_de_documento__c       AS "documentNumber",
              col_bmcrf_tipo_de_anticipo__c       AS "typeOfAdvance",
              col_bmcrf_validacion_del_boleto__c  AS "ticketValidation",
              col_bmcrf_accion__c                 AS "action",
              col_bmcrf_prioridad_de_pago__c      AS "paymentPriority"
       ${where}
       ORDER  BY col_createddate ASC NULLS LAST, col_id ASC
       LIMIT  $2 OFFSET $3`,
      [ticketId, pageSize, (page - 1) * pageSize],
    ),
    getPool().query<{ total: string }>(`SELECT COUNT(*) AS total ${where}`, [ticketId]),
  ]);

  return { rows: rowsResult.rows, totalItems: Number(countResult.rows[0]!.total) };
};

/** Bank accounts 1..15 of one AF payment. NOT_FOUND if the ticket doesn't exist. */
export const getAfPaymentBankAccountDetailsModel = async (
  ticketId: string,
): Promise<GetAfPaymentBankAccountDetailsResult> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AfPaymentBankAccountDetail>(
    `SELECT col_bmcrf_bank_account_1__c    AS "Bank Account 1",
            col_bmcrf_cantidad_1__c        AS "Amount 1",
            col_bmcrf_payment_detail_1__c  AS "Payment Detail 1",
            col_bmcrf_bank_account_2__c    AS "Bank Account 2",
            col_bmcrf_cantidad_2__c        AS "Amount 2",
            col_bmcrf_payment_detail_2__c  AS "Payment Detail 2",
            col_bmcrf_bank_account_3__c    AS "Bank Account 3",
            col_bmcrf_cantidad_3__c        AS "Amount 3",
            col_bmcrf_payment_detail_3__c  AS "Payment Detail 3",
            col_bmcrf_bank_account_4__c    AS "Bank Account 4",
            col_bmcrf_cantidad_4__c        AS "Amount 4",
            col_bmcrf_payment_detail_4__c  AS "Payment Detail 4",
            col_bmcrf_bank_account_5__c    AS "Bank Account 5",
            col_bmcrf_cantidad_5__c        AS "Amount 5",
            col_bmcrf_payment_detail_5__c  AS "Payment Detail 5",
            col_bmcrf_bank_account_6__c    AS "Bank Account 6",
            col_bmcrf_cantidad_6__c        AS "Amount 6",
            col_bmcrf_payment_detail_6__c  AS "Payment Detail 6",
            col_bmcrf_bank_account_7__c    AS "Bank Account 7",
            col_bmcrf_cantidad_7__c        AS "Amount 7",
            col_bmcrf_payment_detail_7__c  AS "Payment Detail 7",
            col_bmcrf_bank_account_8__c    AS "Bank Account 8",
            col_bmcrf_cantidad_8__c        AS "Amount 8",
            col_bmcrf_payment_detail_8__c  AS "Payment Detail 8",
            col_bmcrf_bank_account_9__c    AS "Bank Account 9",
            col_bmcrf_cantidad_9__c        AS "Amount 9",
            col_bmcrf_payment_detail_9__c  AS "Payment Detail 9",
            col_bmcrf_bank_account_10__c   AS "Bank Account 10",
            col_bmcrf_cantidad_10__c       AS "Amount 10",
            col_bmcrf_payment_detail_10__c AS "Payment Detail 10",
            col_bmcrf_bank_account_11__c   AS "Bank Account 11",
            col_bmcrf_cantidad_11__c       AS "Amount 11",
            col_bmcrf_payment_detail_11__c AS "Payment Detail 11",
            col_bmcrf_bank_account_12__c   AS "Bank Account 12",
            col_bmcrf_cantidad_12__c       AS "Amount 12",
            col_bmcrf_payment_detail_12__c AS "Payment Detail 12",
            col_bmcrf_bank_account_13__c   AS "Bank Account 13",
            col_bmcrf_cantidad_13__c       AS "Amount 13",
            col_bmcrf_payment_detail_13__c AS "Payment Detail 13",
            col_bmcrf_bank_account_14__c   AS "Bank Account 14",
            col_bmcrf_cantidad_14__c       AS "Amount 14",
            col_bmcrf_payment_detail_14__c AS "Payment Detail 14",
            col_bmcrf_bank_account_15__c   AS "Bank Account 15",
            col_bmcrf_cantidad_15__c       AS "Amount 15",
            col_bmcrf_payment_detail_15__c AS "Payment Detail 15"
     FROM   ${gostSchema}.tbl_gost_stl_pago_af
     WHERE  col_id = $1`,
    [ticketId],
  );
  const bankAccountDetails = result.rows[0];

  return bankAccountDetails ? { bankAccountDetails } : { error: "NOT_FOUND" };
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

// ─── Landing page ───────────────────────────────────────────────────────────────

const afPaymentTable = (): string => `${getConfig().gostSchema}.tbl_gost_stl_pago_af`;

/**
 * API name → DB column (data team mapping).
 * Only these fixed names are ever put into SQL text; user values always go in as $1, $2, ...
 */
const COLUMN: Record<AfPaymentSortCol, string> = {
  ticketNumber: "col_name",
  customer: "col_bmcrf_farmer_name__c",
  team: "col_ownerid",
  assignedUser: "col_bmcrf_assigned_user__c",
  status: "col_bmcrf_estado__c",
  createdDate: "col_bmcrf_createddate_clone__c",
};

/** Dropdown filter → DB column. */
const FILTER_COLUMN: Record<AfPaymentOptionFilter, string> = {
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
 * Punctuation is turned into spaces in every column, e.g. "PAF-000001" → paf, 000001;
 * "S.A." → s, a; the creation date is stored as "2026 10 03".
 */
const SEARCH_VECTOR = "col_pago_af_search_vector";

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
export const buildAfPaymentWhere = (
  filters: AfPaymentFilters,
  ignoreFilter?: AfPaymentOptionFilter,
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

const DEFAULT_SORT: AfPaymentSortItem[] = [{ col: "createdDate", dir: "desc" }];

/**
 * Builds the ORDER BY clause. No sort chosen → newest first.
 * Empty values go last. col_id is always added at the end so rows with equal values keep
 * the same order on every request (no ticket repeated or skipped between pages).
 */
const buildOrderBy = (sort: AfPaymentSortItem[]): string => {
  const sortItems = sort.length ? sort : DEFAULT_SORT;
  const columns = sortItems.map(({ col, dir }) => {
    const direction = dir === "asc" ? "ASC" : "DESC";
    return `${COLUMN[col]} ${direction} NULLS LAST`;
  });
  return `ORDER BY ${columns.join(", ")}, col_id ASC`;
};

/** get-data: one page of tickets, plus how many tickets match in total. */
export const getAfPaymentListModel = async (
  filters: AfPaymentFilters,
  sort: AfPaymentSortItem[],
  page: number,
  pageSize: number,
): Promise<{ rows: AfPaymentListRow[]; total: number }> => {
  const { where, params } = buildAfPaymentWhere(filters);
  const offset = (page - 1) * pageSize;

  // LIMIT and OFFSET take the next two placeholder numbers after the filter values.
  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;

  const rowsQuery = `
    SELECT ${SELECT_COLUMNS}
    FROM   ${afPaymentTable()}
    ${where}
    ${buildOrderBy(sort)}
    LIMIT  ${limitPlaceholder} OFFSET ${offsetPlaceholder}`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM   ${afPaymentTable()}
    ${where}`;

  // Both run at the same time, so the response waits only for the slower one.
  const [rowsResult, countResult] = await Promise.all([
    getPool().query<AfPaymentListRow>(rowsQuery, [...params, pageSize, offset]),
    getPool().query<{ total: string }>(countQuery, params),
  ]);

  return { rows: rowsResult.rows, total: Number(countResult.rows[0]!.total) };
};

/**
 * get-filter-options: the distinct non-empty values of one dropdown (A–Z), narrowed by every
 * other active filter and the search box, but not by the dropdown's own selection.
 */
export const getAfPaymentDistinctModel = async (
  dropdown: AfPaymentOptionFilter,
  filters: AfPaymentFilters,
): Promise<string[]> => {
  const column = FILTER_COLUMN[dropdown];
  const { where, params } = buildAfPaymentWhere(filters, dropdown);

  const query = `
    SELECT DISTINCT ${column} AS value
    FROM   ${afPaymentTable()}
    ${where} AND NULLIF(TRIM(${column}), '') IS NOT NULL
    ORDER  BY value`;

  const result = await getPool().query<{ value: string }>(query, params);
  return result.rows.map((r) => r.value);
};
