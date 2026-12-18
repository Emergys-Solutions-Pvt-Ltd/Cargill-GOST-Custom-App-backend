import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  AdjustmentFilters,
  AdjustmentListRow,
  AdjustmentOptionFilter,
  AdjustmentSortCol,
  AdjustmentSortItem,
  AdjustmentTicketDetails,
  AttachmentDetail,
  BankAccountDetail,
  GetBankAccountDetailsResult,
  HistoryEntry,
  CountryDetailRow,
  GetCountryDetailsBody,
  GetTicketDetailsResult,
} from "./adjustment.types.js";

/**
 * One adjustment ticket for the "Ticket Details" card.
 * Single table: tbl_gost_stl_request_adjustment_load. Columns follow the data team's mapping,
 * in mapping order.
 */
export const getTicketDetailsModel = async (ticketId: string): Promise<GetTicketDetailsResult> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AdjustmentTicketDetails>(
    `SELECT col_id                                  AS "ticketId",
            col_name                                AS "ticketNumber",
            col_stl_cliente_name__c                 AS "client",
            col_stl_cliente__c                      AS "abNumber",
            col_stl_corredor__c                     AS "broker",
            col_stl_acopio__c                       AS "collection",
            col_stl_documento_asociado__c           AS "relatedDocument",
            col_stl_instrumento_de_ajuste__c        AS "adjustmentInstrument",
            col_stl_numero_de_documento_asociado__c AS "relatedDocumentNumber",
            col_stl_moneda__c                       AS "currency",
            col_stl_tarifa__c                       AS "rate",
            col_stl_total__c::text                  AS "total",
            col_stl_motivo_del_ajuste__c            AS "adjustmentReason",
            col_stl_observaciones__c                AS "observations",
            col_stl_payments_reviews__c             AS "paymentReviews",
            col_stl_n_de_ajuste__c                  AS "adjustmentNumber",
            col_stl_bu_nombre__c                    AS "requestedBuUser",
            col_stl_revisi_n_de_pag__c              AS "lastPaymentUser",
            col_stl_team_field__c                   AS "assignedEquipment",
            col_stl_usuarion_asignado__c            AS "assignedUser",
            col_createddate                         AS "creationDate",
            col_stl_producto__c                     AS "product",
            col_stl_concepto_de_ajuste__c           AS "adjustmentConcept",
            col_stl_acopiador_productor__c          AS "collectorProducer",
            col_stl_cosecha__c                      AS "harvest",
            col_stl_comercial_solicitante__c        AS "requestingSalesRepresentative",
            col_stl_toneladas_ajustadas__c          AS "adjustedTons",
            col_stl_accion_de_liquidacion_pago__c   AS "settlementPaymentAction",
            col_stl_status__c                        AS "status",
            col_stl_certification_feedback__c       AS "certificationComment",
            col_stl_payment_control_comments__c     AS "paymentControlComments",
            col_stl_certificaci_n_modif__c          AS "lastCertificationUser",
            col_stl_control_de_pagos__c             AS "lastPaymentControlUser"
     FROM   ${gostSchema}.tbl_gost_stl_request_adjustment_load
     WHERE  col_id = $1`,
    [ticketId],
  );

  return result.rows[0] ?? { error: "NOT_FOUND" };
};

/**
 * "Country Details" table of one adjustment: tbl_gost_stl_pending_payment rows whose lookup
 * col_stl_request_adjustment_load__c points to the adjustment. Oldest first; col_id keeps pages stable.
 */
export const getCountryDetailsModel = async ({
  ticketId,
  page,
  pageSize,
}: GetCountryDetailsBody): Promise<{ rows: CountryDetailRow[]; totalItems: number }> => {
  const { gostSchema } = getConfig();
  const where = `FROM ${gostSchema}.tbl_gost_stl_pending_payment WHERE col_stl_request_adjustment_load__c = $1`;

  const [rowsResult, countResult] = await Promise.all([
    getPool().query<CountryDetailRow>(
      `SELECT col_bmcrf_elevador__c         AS "countryStation",
              col_bmcrf_nro_doc__c          AS "documentNumber",
              col_bmcrf_cuit__c             AS "taxId",
              col_bmcrf_doc_type__c         AS "documentType",
              col_bmcrf_detail__c           AS "detail",
              col_bmcrf_balance_doc__c      AS "balanceDocument",
              col_bmcrf_product__c          AS "product",
              col_bmcrf_payment_action__c   AS "paymentAction",
              col_bmcrf_state__c            AS "status",
              col_bmcrf_checkbox_test1__c   AS "excuseInterest",
              col_bmcrf_checkbox_test2__c   AS "readjustment",
              col_bmcrf_doc_date__c         AS "documentDate",
              col_bmcrf_maturity_doc__c     AS "maturityDate",
              col_bmcrf_days_delay__c       AS "daysDelay"
       ${where}
       ORDER  BY col_createddate ASC NULLS LAST, col_id ASC
       LIMIT  $2 OFFSET $3`,
      [ticketId, pageSize, (page - 1) * pageSize],
    ),
    getPool().query<{ total: string }>(`SELECT COUNT(*) AS total ${where}`, [ticketId]),
  ]);

  return { rows: rowsResult.rows, totalItems: Number(countResult.rows[0]!.total) };
};

/**
 * "Attachment" section of one adjustment: tbl_gost_attachment rows whose col_parentid is the
 * ticket, newest first. Deleted files are skipped.
 */
export const getAttachmentsModel = async (ticketId: string): Promise<AttachmentDetail[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<AttachmentDetail>(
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
 * Farmer bank accounts of one adjustment ("View Account Details"): bank account, amount and
 * payment detail for slots 1..15. NOT_FOUND if the ticket doesn't exist.
 */
export const getBankAccountDetailsModel = async (
  ticketId: string,
): Promise<GetBankAccountDetailsResult> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<BankAccountDetail>(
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
     FROM   ${gostSchema}.tbl_gost_stl_request_adjustment_load
     WHERE  col_id = $1`,
    [ticketId],
  );
  const bankAccountDetails = result.rows[0];

  return bankAccountDetails ? { bankAccountDetails } : { error: "NOT_FOUND" };
};

/**
 * "View History" of one adjustment: tbl_gost_bmcrf_stl_request_adjustment_load__history rows whose
 * col_parentid is the ticket, newest first (col_seq breaks ties). Unknown ticket → empty list.
 */
export const getHistoryModel = async (ticketId: string): Promise<HistoryEntry[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<HistoryEntry>(
    `SELECT col_createddate   AS "createdDate",
            col_createdbyname AS "createdByName",
            col_action        AS "action"
     FROM   ${gostSchema}.tbl_gost_bmcrf_stl_request_adjustment_load__history
     WHERE  col_parentid = $1
     ORDER  BY col_createddate DESC NULLS LAST, col_seq DESC`,
    [ticketId],
  );

  return result.rows;
};

// ─── Landing page ───────────────────────────────────────────────────────────────

const adjustmentTable = (): string =>
  `${getConfig().gostSchema}.tbl_gost_stl_request_adjustment_load`;

/**
 * API name → DB column (data team mapping).
 * Only these fixed names are ever put into SQL text; user values always go in as $1, $2, ...
 */
const COLUMN: Record<AdjustmentSortCol, string> = {
  ticketNumber: "col_name",
  customer: "col_stl_cliente_name__c",
  stockpiling: "col_stl_acopio__c",
  action: "col_stl_accion_de_liquidacion_pago__c",
  adjustmentConcept: "col_stl_concepto_de_ajuste__c",
  team: "col_stl_team_field__c",
  assignedUser: "col_stl_usuarion_asignado__c",
  status: "col_stl_status__c",
  createdDate: "col_createddate",
};

/** Dropdown filter → DB column. Client and Adjustment Concept use different columns than the table (data team filter mapping). */
const FILTER_COLUMN: Record<AdjustmentOptionFilter, string> = {
  team: COLUMN.team,
  status: COLUMN.status,
  client: "col_stl_cliente__c",
  adjustmentConcept: "col_stl_instrumento_de_ajuste__c",
};

/** Dropdowns in filter-panel order. */
const DROPDOWNS: AdjustmentOptionFilter[] = ["team", "status", "client", "adjustmentConcept"];

/** Columns returned for each row of the landing table. */
const SELECT_COLUMNS = `
  col_id                                  AS "id",
  col_name                                AS "ticketNumber",
  col_stl_cliente_name__c                 AS "customer",
  col_stl_acopio__c                       AS "stockpiling",
  col_stl_accion_de_liquidacion_pago__c   AS "action",
  col_stl_concepto_de_ajuste__c           AS "adjustmentConcept",
  col_stl_team_field__c                   AS "team",
  col_stl_usuarion_asignado__c            AS "assignedUser",
  col_stl_status__c                       AS "status",
  col_createddate                         AS "createdDate"`;

/**
 * Generated tsvector column (GIN-indexed) holding the words of all 9 landing-table columns.
 * Punctuation is turned into spaces in every column, e.g. "RAL-000001" → ral, 000001;
 * "S.A." → s, a; the creation date is stored as "2026 10 03".
 */
const SEARCH_VECTOR = "col_request_adjustment_load_search_vector";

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
export const buildAdjustmentWhere = (
  filters: AdjustmentFilters,
  ignoreFilter?: AdjustmentOptionFilter,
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

const DEFAULT_SORT: AdjustmentSortItem[] = [{ col: "createdDate", dir: "desc" }];

/**
 * Builds the ORDER BY clause. No sort chosen → newest first.
 * Empty values go last. col_id is always added at the end so rows with equal values keep
 * the same order on every request (no ticket repeated or skipped between pages).
 */
const buildOrderBy = (sort: AdjustmentSortItem[]): string => {
  const sortItems = sort.length ? sort : DEFAULT_SORT;
  const columns = sortItems.map(({ col, dir }) => {
    const direction = dir === "asc" ? "ASC" : "DESC";
    return `${COLUMN[col]} ${direction} NULLS LAST`;
  });
  return `ORDER BY ${columns.join(", ")}, col_id ASC`;
};

/** get-data: one page of tickets, plus how many tickets match in total. */
export const getAdjustmentListModel = async (
  filters: AdjustmentFilters,
  sort: AdjustmentSortItem[],
  page: number,
  pageSize: number,
): Promise<{ rows: AdjustmentListRow[]; total: number }> => {
  const { where, params } = buildAdjustmentWhere(filters);
  const offset = (page - 1) * pageSize;

  // LIMIT and OFFSET take the next two placeholder numbers after the filter values.
  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;

  const rowsQuery = `
    SELECT ${SELECT_COLUMNS}
    FROM   ${adjustmentTable()}
    ${where}
    ${buildOrderBy(sort)}
    LIMIT  ${limitPlaceholder} OFFSET ${offsetPlaceholder}`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM   ${adjustmentTable()}
    ${where}`;

  // Both run at the same time, so the response waits only for the slower one.
  const [rowsResult, countResult] = await Promise.all([
    getPool().query<AdjustmentListRow>(rowsQuery, [...params, pageSize, offset]),
    getPool().query<{ total: string }>(countQuery, params),
  ]);

  return { rows: rowsResult.rows, total: Number(countResult.rows[0]!.total) };
};

/**
 * get-filter-options: the distinct non-empty values of one dropdown (A–Z), narrowed by every
 * other active filter and the search box, but not by the dropdown's own selection.
 */
export const getAdjustmentDistinctModel = async (
  dropdown: AdjustmentOptionFilter,
  filters: AdjustmentFilters,
): Promise<string[]> => {
  const column = FILTER_COLUMN[dropdown];
  const { where, params } = buildAdjustmentWhere(filters, dropdown);

  const query = `
    SELECT DISTINCT ${column} AS value
    FROM   ${adjustmentTable()}
    ${where} AND NULLIF(TRIM(${column}), '') IS NOT NULL
    ORDER  BY value`;

  const result = await getPool().query<{ value: string }>(query, params);
  return result.rows.map((r) => r.value);
};
