import type { QueryResult } from "pg";
import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  CountRow,
  AttachmentRow,
  AttachmentViewLogRow,
  PaymentTicketFilters,
  PaymentTicketHistoryRow,
  PaymentTicketListRow,
  PaymentTicketOptionFilter,
  PaymentTicketRow,
  PaymentTicketSortCol,
  PaymentTicketSortItem,
  PendingPaymentDetailRow,
  PendingPaymentRow,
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
const hasSearchText = (text: string | undefined): text is string =>
  !!text && /[\p{L}\p{N}]/u.test(text);

/**
 * A search that is only a date or year-month ("2026-11-10", "2026/11", "2026.11.10"). The vector
 * stores a row's date as the words "2026 11 10", so such a search must match those words in that
 * order (phraseto_tsquery); with plainto_tsquery "2026-11-10" would also find 2026-10-11.
 */
const DATE_SEARCH = "^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$";

/**
 * Whole-word search, same as RBAC. The search text gets the same cleanup as the vector
 * (punctuation → spaces), then plainto_tsquery ANDs the words (dates: see DATE_SEARCH): any order, any column,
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
): Promise<{ rows: PaymentTicketListRow[]; total: number }> => {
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
    getPool().query<PaymentTicketListRow>(rowsQuery, [...params, pageSize, offset]),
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

// ═══ Ticket details page ═══════════════════════════════════════════════════════════

/** Fetches the payment ticket header. Empty result if not found / deleted. */
export const queryPaymentTicketDetails = (
  ticketId: string,
): Promise<QueryResult<PaymentTicketRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      pt.col_id                                          AS "id",
      pt.col_bmcrf_ticket_number__c                      AS "Ticket Number",
      pt.col_bmcrf_team__c                               AS "Team",
      pt.col_bmcrf_client_name__c                        AS "Client",
      pt.col_bmcrf_status__c                             AS "Status",
      pt.col_bmcrf_createddateclone__c::text             AS "Created Date",
      pt.col_bmcrf_payment_priority__c                   AS "Payment Priority",
      pt.col_bmcrf_assigned_user__c                      AS "Assigned User",
      pt.col_bmcrf_observation__c                        AS "BU Observation",
      pt.col_bmcrf_settlement_observation__c             AS "Settlement Observation",
      pt.col_bmcrf_control_obseravation__c               AS "Control Observation",
      pt.col_bmcrf_payment_observation__c                AS "Payment Observation",
      pt.col_bmcrf_payment_control_observation__c        AS "Payment Control Observation",
      pt.col_bmcrf_approval_type__c                      AS "Approval Type",
      pt.col_approver_comments                           AS "Approver's Comments",
      pt.col_bmcrf_approval_submitted_on__c              AS "Approval Submitted On",
      pt.col_bmcrf_remedyforce_ticket_number__c          AS "Remedyforce Ticket Number",
      pt.col_bmcrf_requested_bu_user__c                  AS "Requested BU User",
      pt.col_bmcrf_last_assigned_settlement_user__c      AS "Last Settlement User",
      pt.col_bmcrf_last_assigned_control_user__c         AS "Last Control User",
      pt.col_bmcrf_last_assigned_payment_user__c         AS "Last Payment User",
      pt.col_bmcrf_last_assigned_payment_control_user__c AS "Last Payment Control User"
    FROM ${gostSchema}.tbl_gost_stl_payment_ticket pt
    WHERE pt.col_id = $1
      AND pt.col_isdeleted IS NOT TRUE
    LIMIT 1
  `;
  return getPool().query<PaymentTicketRow>(sql, [ticketId]);
};

/** Fetches one page of pending-payment lines linked to a payment ticket. */
export const queryPendingPayments = (
  ticketId: string,
  pageSize: number,
  offset: number,
): Promise<QueryResult<PendingPaymentRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      pp.col_id                       AS "id",
      pp.col_bmcrf_elevador__c AS "Country Station",
      pp.col_bmcrf_nro_doc__c         AS "Nro Doc",
      pp.col_bmcrf_client__c          AS "Client",
      pp.col_bmcrf_cuit__c::text      AS "CUIT",
      pp.col_bmcrf_doc_type__c        AS "Doc Type",
      pp.col_bmcrf_detail__c          AS "Detail",
      pp.col_bmcrf_balance_doc__c     AS "Balance Doc",
      pp.col_bmcrf_product__c         AS "Product",
      pp.col_bmcrf_payment_action__c  AS "Payment Action",
      pp.col_bmcrf_state__c           AS "State",
      pp.col_bmcrf_checkbox_test1__c  AS "Excuse interest",
      pp.col_bmcrf_checkbox_test2__c  AS "Readjustment",
      pp.col_bmcrf_doc_date__c        AS "Doc Date",
      pp.col_bmcrf_maturity_doc__c    AS "Maturity Doc",
      pp.col_bmcrf_days_delay__c      AS "Days Delay"
    FROM ${gostSchema}.tbl_gost_stl_pending_payment pp
    WHERE pp.col_bmcrf_stl_payment_ticket__c = $1
      AND pp.col_isdeleted IS NOT TRUE
    ORDER BY pp.col_createddate ASC, pp.col_id ASC
    LIMIT $2 OFFSET $3
  `;
  return getPool().query<PendingPaymentRow>(sql, [ticketId, pageSize, offset]);
};

/** Fetches the detail fields of a single pending-payment line. Empty result if not found / deleted. */
export const queryPendingPaymentDetails = (
  ticketId: string,
): Promise<QueryResult<PendingPaymentDetailRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      pp.col_id                        AS "id",
      pp.col_bmcrf_days_delay__c       AS "Days Delay",
      pp.col_bmcrf_harvest__c          AS "Harvest",
      pp.col_bmcrf_transmitter__c      AS "Transmitter",
      pp.col_bmcrf_detail__c           AS "Detail",
      pp.col_bmcrf_billing_type__c     AS "Billing Type",
      pp.col_bmcrf_createddateclone__c::text AS "Created Date",
      pp.col_bmcrf_aging__c            AS "Aging",
      pp.col_bmcrf_aging_2__c          AS "Aging 2",
      pp.col_bmcrf_bank_account_1__c    AS "Bank Account 1",
      pp.col_bmcrf_bank_account_2__c    AS "Bank Account 2",
      pp.col_bmcrf_bank_account_3__c    AS "Bank Account 3",
      pp.col_bmcrf_bank_account_4__c    AS "Bank Account 4",
      pp.col_bmcrf_bank_account_5__c    AS "Bank Account 5",
      pp.col_bmcrf_bank_account_6__c    AS "Bank Account 6",
      pp.col_bmcrf_bank_account_7__c    AS "Bank Account 7",
      pp.col_bmcrf_bank_account_8__c    AS "Bank Account 8",
      pp.col_bmcrf_bank_account_9__c    AS "Bank Account 9",
      pp.col_bmcrf_bank_account_10__c   AS "Bank Account 10",
      pp.col_bmcrf_bank_account_11__c   AS "Bank Account 11",
      pp.col_bmcrf_bank_account_12__c   AS "Bank Account 12",
      pp.col_bmcrf_bank_account_13__c   AS "Bank Account 13",
      pp.col_bmcrf_bank_account_14__c   AS "Bank Account 14",
      pp.col_bmcrf_bank_account_15__c   AS "Bank Account 15",
      pp.col_bmcrf_cantidad_1__c        AS "Quantity 1",
      pp.col_bmcrf_cantidad_2__c        AS "Quantity 2",
      pp.col_bmcrf_cantidad_3__c        AS "Quantity 3",
      pp.col_bmcrf_cantidad_4__c        AS "Quantity 4",
      pp.col_bmcrf_cantidad_5__c        AS "Quantity 5",
      pp.col_bmcrf_cantidad_6__c        AS "Quantity 6",
      pp.col_bmcrf_cantidad_7__c        AS "Quantity 7",
      pp.col_bmcrf_cantidad_8__c        AS "Quantity 8",
      pp.col_bmcrf_cantidad_9__c        AS "Quantity 9",
      pp.col_bmcrf_cantidad_10__c       AS "Quantity 10",
      pp.col_bmcrf_cantidad_11__c       AS "Quantity 11",
      pp.col_bmcrf_cantidad_12__c       AS "Quantity 12",
      pp.col_bmcrf_cantidad_13__c       AS "Quantity 13",
      pp.col_bmcrf_cantidad_14__c       AS "Quantity 14",
      pp.col_bmcrf_cantidad_15__c       AS "Quantity 15",
      pp.col_bmcrf_payment_detail_1__c  AS "Payment Detail 1",
      pp.col_bmcrf_payment_detail_2__c  AS "Payment Detail 2",
      pp.col_bmcrf_payment_detail_3__c  AS "Payment Detail 3",
      pp.col_bmcrf_payment_detail_4__c  AS "Payment Detail 4",
      pp.col_bmcrf_payment_detail_5__c  AS "Payment Detail 5",
      pp.col_bmcrf_payment_detail_6__c  AS "Payment Detail 6",
      pp.col_bmcrf_payment_detail_7__c  AS "Payment Detail 7",
      pp.col_bmcrf_payment_detail_8__c  AS "Payment Detail 8",
      pp.col_bmcrf_payment_detail_9__c  AS "Payment Detail 9",
      pp.col_bmcrf_payment_detail_10__c AS "Payment Detail 10",
      pp.col_bmcrf_payment_detail_11__c AS "Payment Detail 11",
      pp.col_bmcrf_payment_detail_12__c AS "Payment Detail 12",
      pp.col_bmcrf_payment_detail_13__c AS "Payment Detail 13",
      pp.col_bmcrf_payment_detail_14__c AS "Payment Detail 14",
      pp.col_bmcrf_payment_detail_15__c AS "Payment Detail 15"
    FROM ${gostSchema}.tbl_gost_stl_pending_payment pp
    WHERE pp.col_bmcrf_stl_payment_ticket__c = $1
      AND pp.col_isdeleted IS NOT TRUE
    LIMIT 1
  `;
  return getPool().query<PendingPaymentDetailRow>(sql, [ticketId]);
};

/** Counts the pending-payment lines linked to a payment ticket. */
export const countPendingPayments = (ticketId: string): Promise<QueryResult<CountRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT COUNT(*) AS "total"
    FROM ${gostSchema}.tbl_gost_stl_pending_payment pp
    WHERE pp.col_bmcrf_stl_payment_ticket__c = $1
      AND pp.col_isdeleted IS NOT TRUE
  `;
  return getPool().query<CountRow>(sql, [ticketId]);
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

/** Fetches all history entries for a payment ticket (newest first). */
export const queryPaymentTicketHistory = (
  ticketId: string,
): Promise<QueryResult<PaymentTicketHistoryRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      h.col_createddate   AS "Created Date",
      h.col_createdbyname AS "Created By",
      h.col_action        AS "Action"
    FROM ${gostSchema}.tbl_gost_stl_payment_ticket__history h
    WHERE h.col_parentid = $1
    ORDER BY h.col_createddate DESC, h.col_seq DESC, h.col_historyid DESC
  `;
  return getPool().query<PaymentTicketHistoryRow>(sql, [ticketId]);
};
