import type { QueryResult } from "pg";
import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  AttachmentRow,
  AuthorizationSalesOutstandingRow,
  BalanceProducerRow,
  BillPendingFreightRow,
  CountRow,
  DailyActionFilters,
  DailyActionOptionFilter,
  DailyActionRow,
  DailyActionSortCol,
  DailyActionSortItem,
  HistoryRow,
  ServicesPendingBillRow,
  TicketDetailsRow,
  UnsoldStockRow,
} from "./daily-action-entries.types.js";

// ─── Table and columns ──────────────────────────────────────────────────────────

const dailyActionTable = (): string => `${getConfig().gostSchema}.tbl_gost_stl_daily_action_ticket`;

/**
 * API name → DB column (data team mapping).
 * Only these fixed names are ever put into SQL text; user values always go in as $1, $2, ...
 */
const COLUMN: Record<DailyActionSortCol, string> = {
  ticketNumber: "col_name",
  subsidiary: "col_bmcrf_country_station__c",
  farmerName: "col_bmcrf_farmer_name__c",
  createdDate: "col_createdateclone__c",
  status: "col_bmcrf_status__c",
  team: "col_bmcrf_team__c",
  assignedUser: "col_bmcrf_assigned_user__c",
};

/** Columns returned for each row of the landing table. */
const SELECT_COLUMNS = `
  col_id                          AS "id",
  col_name                        AS "ticketNumber",
  col_bmcrf_country_station__c    AS "subsidiary",
  col_bmcrf_farmer_name__c        AS "farmerName",
  col_createdateclone__c::text    AS "createdDate",
  col_bmcrf_status__c             AS "status",
  col_bmcrf_team__c               AS "team",
  col_bmcrf_assigned_user__c      AS "assignedUser"`;

// ─── Search box ─────────────────────────────────────────────────────────────────

/**
 * Generated tsvector column (GIN-indexed) holding the words of all 7 landing-table columns.
 * Punctuation is turned into spaces in every column, e.g. "DAT-000001" → dat, 000001;
 * "S.A." → s, a; the date is stored as "2026 10 01".
 */
const SEARCH_VECTOR = "col_daily_action_ticket_search_vector";

/** True when the text has at least one letter or digit (otherwise: no filter). */
const hasText = (text: string | undefined): text is string => !!text && /[\p{L}\p{N}]/u.test(text);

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
 * Text-box filter (Farmer Name, Assigned User): the column contains the typed text, ignoring case.
 * strpos is used instead of ILIKE so % and _ typed by the user are matched literally.
 */
const containsRule = (column: string, placeholder: string): string =>
  `strpos(lower(${column}), lower(${placeholder})) > 0`;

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
export const buildDailyActionWhere = (
  filters: DailyActionFilters,
  ignoreFilter?: DailyActionOptionFilter,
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
  if (filters.subsidiary.length && ignoreFilter !== "subsidiary") {
    rules.push(`${COLUMN.subsidiary} = ANY(${addParam(filters.subsidiary)}::text[])`);
  }

  // Text boxes: part of the name is enough.
  if (filters.farmerName) {
    rules.push(containsRule(COLUMN.farmerName, addParam(filters.farmerName)));
  }
  if (filters.assignedUser) {
    rules.push(containsRule(COLUMN.assignedUser, addParam(filters.assignedUser)));
  }

  // Date range (both ends included; the column is a date).
  if (filters.createdDateFrom) {
    rules.push(`${COLUMN.createdDate} >= ${addParam(filters.createdDateFrom)}::date`);
  }
  if (filters.createdDateTo) {
    rules.push(`${COLUMN.createdDate} <= ${addParam(filters.createdDateTo)}::date`);
  }

  // Search box: every word must be a whole word of some column (case-insensitive).
  if (hasText(filters.globalSearch)) {
    rules.push(searchRule(addParam(filters.globalSearch)));
  }

  return { where: `WHERE ${rules.join(" AND ")}`, params };
};

// ─── ORDER BY ───────────────────────────────────────────────────────────────────

const DEFAULT_SORT: DailyActionSortItem[] = [{ col: "createdDate", dir: "desc" }];

/**
 * Builds the ORDER BY clause. No sort chosen → newest first.
 * Empty values go last. col_id is always added at the end so rows with equal values keep
 * the same order on every request (no ticket repeated or skipped between pages).
 */
const buildOrderBy = (sort: DailyActionSortItem[]): string => {
  const sortItems = sort.length ? sort : DEFAULT_SORT;
  const columns = sortItems.map(({ col, dir }) => {
    const direction = dir === "asc" ? "ASC" : "DESC";
    return `${COLUMN[col]} ${direction} NULLS LAST`;
  });
  return `ORDER BY ${columns.join(", ")}, col_id ASC`;
};

// ─── Queries ────────────────────────────────────────────────────────────────────

/** get-data: one page of tickets, plus how many tickets match in total. */
export const getDailyActionListModel = async (
  filters: DailyActionFilters,
  sort: DailyActionSortItem[],
  page: number,
  pageSize: number,
): Promise<{ rows: DailyActionRow[]; total: number }> => {
  const { where, params } = buildDailyActionWhere(filters);
  const offset = (page - 1) * pageSize;

  // LIMIT and OFFSET take the next two placeholder numbers after the filter values.
  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;

  const rowsQuery = `
    SELECT ${SELECT_COLUMNS}
    FROM   ${dailyActionTable()}
    ${where}
    ${buildOrderBy(sort)}
    LIMIT  ${limitPlaceholder} OFFSET ${offsetPlaceholder}`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM   ${dailyActionTable()}
    ${where}`;

  // Both run at the same time, so the response waits only for the slower one.
  const [rowsResult, countResult] = await Promise.all([
    getPool().query<DailyActionRow>(rowsQuery, [...params, pageSize, offset]),
    getPool().query<{ total: string }>(countQuery, params),
  ]);

  return { rows: rowsResult.rows, total: Number(countResult.rows[0]!.total) };
};

/**
 * get-filter-options: the distinct non-empty values of one dropdown (A–Z), narrowed by every
 * other active filter and the search box, but not by the dropdown's own selection.
 */
export const getDailyActionDistinctModel = async (
  dropdown: DailyActionOptionFilter,
  filters: DailyActionFilters,
): Promise<string[]> => {
  const column = COLUMN[dropdown];
  const { where, params } = buildDailyActionWhere(filters, dropdown);

  const query = `
    SELECT DISTINCT ${column} AS value
    FROM   ${dailyActionTable()}
    ${where} AND NULLIF(TRIM(${column}), '') IS NOT NULL
    ORDER  BY value`;

  const result = await getPool().query<{ value: string }>(query, params);
  return result.rows.map((r) => r.value);
};

// ─── Ticket details ──────────────────────────────────────────────────────────

// Every drill-down table links to the ticket through col_bmcrf_stl_daily_action_ticket__c.
// col_isdeleted is BOOLEAN on every table here; on tbl_gost_stl_unsold_stocks the DDL script says
// VARCHAR, so that table compares it as text to work with either type.

// ---------------------------------------------------------------------------
// Ticket
// ---------------------------------------------------------------------------

/** Returns one row when the Daily Action ticket exists and is not soft-deleted. */
export const queryTicketExists = (ticketId: string): Promise<QueryResult> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT 1
    FROM ${gostSchema}.tbl_gost_stl_daily_action_ticket t
    WHERE t.col_id = $1
      AND t.col_isdeleted IS NOT TRUE
  `;
  return getPool().query(sql, [ticketId]);
};

/** Ticket details page header. Empty result if not found / deleted. */
export const queryTicketDetails = (ticketId: string): Promise<QueryResult<TicketDetailsRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      t.col_id                                   AS "id",
      t.col_name                                 AS "Ticket Number",
      t.col_bmcrf_country_station__c             AS "Subsidiary",
      t.col_bmcrf_farmer_name__c                 AS "Farmer Name",
      t.col_bmcrf_status__c                      AS "Status",
      t.col_bmcrf_stl_farmer_cuit__c             AS "AB Client",
      t.col_createdateclone__c::text             AS "Date",
      t.col_bmcrf_team__c                        AS "Team",
      t.col_bmcrf_assigned_user__c               AS "Assigned User",
      t.col_stl_daily_action_ticket_existing__c  AS "Existing Ticket",
      t.col_bmcrf_certification_observation__c   AS "Certification Observations",
      t.col_bmcrf_settlement_observation__c      AS "Settlement Observations",
      t.col_bmcrf_control_observation__c         AS "Control Observations",
      t.col_bmcrf_payment_observation__c         AS "Payment Observations",
      t.col_bmcrf_observations__c                AS "BU Observations",
      t.col_bmcrf_payment_control_observation__c AS "Payment Control Observation",
      t.col_bmcrf_last_assigned_user__c          AS "Last Assigned User",
      t.col_bmcrf_last_bu_user__c                AS "Last BU User",
      t.col_bmcrf_last_certification_user__c     AS "Last Certification User",
      t.col_bmcrf_last_settlement_user__c        AS "Last Settlement User",
      t.col_bmcrf_last_control_user__c           AS "Last Control User",
      t.col_bmcrf_last_payment_user__c           AS "Last Payment User",
      t.col_bmcrf_last_payment_control_user__c   AS "Last Payment Control User",
      t.col_bmcrf_approval_submitted_on__c       AS "Approval Submitted On",
      t.col_approver_comments                    AS "Approver Comments"

    FROM ${gostSchema}.tbl_gost_stl_daily_action_ticket t
    WHERE t.col_id = $1
      AND t.col_isdeleted IS NOT TRUE
    LIMIT 1
  `;
  return getPool().query<TicketDetailsRow>(sql, [ticketId]);
};

/** Non-deleted attachments of the ticket (tbl_gost_attachment.col_parentid = ticket id), newest first. */
export const getAttachmentsModel = async (ticketId: string): Promise<AttachmentRow[]> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      a.col_id                                          AS "attachmentId",
      a.col_name                                        AS "fileName",
      a.col_contenttype                                 AS "contentType",
      a.col_bodylength::float8                          AS "fileSize",
      a.col_s3relativepath                              AS "relativePath",
      COALESCE(a.col_createddate, a.col_created_at)     AS "createdDate",
      COALESCE(a.col_created_by_user, a.col_created_by) AS "createdBy"
    FROM ${gostSchema}.tbl_gost_attachment a
    WHERE a.col_parentid = $1
      AND a.col_isdeleted IS NOT TRUE
    ORDER BY COALESCE(a.col_createddate, a.col_created_at) DESC NULLS LAST, a.col_id
  `;
  const result = await getPool().query<AttachmentRow>(sql, [ticketId]);
  return result.rows;
};

/**
 * "View History" of the ticket (tbl_gost_stl_daily_action_ticket__history.col_parentid = ticket id),
 * newest first; col_seq breaks ties. The history table has no col_isdeleted column.
 */
export const queryHistory = (ticketId: string): Promise<QueryResult<HistoryRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      h.col_createddate   AS "createdDate",
      h.col_createdbyname AS "createdByName",
      h.col_action        AS "action"
    FROM ${gostSchema}.tbl_gost_stl_daily_action_ticket__history h
    WHERE h.col_parentid = $1
    ORDER BY h.col_createddate DESC NULLS LAST, h.col_seq DESC NULLS LAST
  `;
  return getPool().query<HistoryRow>(sql, [ticketId]);
};

// ---------------------------------------------------------------------------
// Authorization sales outstanding
// ---------------------------------------------------------------------------

/** Fetches one page of authorization sales outstanding rows of the ticket. */
export const queryAuthorizationSalesOutstanding = (
  ticketId: string,
  pageSize: number,
  offset: number,
): Promise<QueryResult<AuthorizationSalesOutstandingRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      aso.col_id                              AS "id",
      aso.col_bmcrf_sales_number__c           AS "Sales Number",
      aso.col_bmcrf_sales_type__c             AS "Sales Type",
      aso.col_bmcrf_sales_date__c             AS "SLIP Number",
      aso.col_bmcrf_product__c                AS "Product",
      aso.col_bmcrf_peak_year__c              AS "Peak Year",
      aso.col_bmcrf_sales_price__c            AS "Sales Price",
      aso.col_bmcrf_tons_pending_to_settle__c AS "Tons Pending to Settle",
      aso.col_bmcrf_tons_avalaible__c         AS "Available Tons",
      aso.col_bmcrf_tons_to_be_settled__c     AS "Tons to be Settled",
      aso.col_bmcrf_settlement_action__c      AS "Settlement Action",
      aso.col_bmcrf_payment_action__c         AS "Payment Action",
      aso.col_bmcrf_priority_payment1__c      AS "Priority Payment"
    FROM ${gostSchema}.tbl_gost_stl_authorization_sales_outstanding aso
    WHERE aso.col_bmcrf_stl_daily_action_ticket__c = $1
      AND aso.col_isdeleted IS NOT TRUE
    ORDER BY aso.col_createddate DESC NULLS LAST, aso.col_id
    LIMIT $2 OFFSET $3
  `;
  return getPool().query<AuthorizationSalesOutstandingRow>(sql, [ticketId, pageSize, offset]);
};

/** Counts the authorization sales outstanding rows of the ticket. */
export const countAuthorizationSalesOutstanding = (
  ticketId: string,
): Promise<QueryResult<CountRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT COUNT(*) AS "total"
    FROM ${gostSchema}.tbl_gost_stl_authorization_sales_outstanding aso
    WHERE aso.col_bmcrf_stl_daily_action_ticket__c = $1
      AND aso.col_isdeleted IS NOT TRUE
  `;
  return getPool().query<CountRow>(sql, [ticketId]);
};

// ---------------------------------------------------------------------------
// Balance producer
// ---------------------------------------------------------------------------

/** Fetches one page of balance producer rows of the ticket. */
export const queryBalanceProducer = (
  ticketId: string,
  pageSize: number,
  offset: number,
): Promise<QueryResult<BalanceProducerRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      bp.col_id                                 AS "id",
      bp.col_bmcrf_doc_number__c                AS "Doc Number",
      bp.col_bmcrf_subsidiary__c                AS "Subsidiary",
      bp.col_bmcrf_doc_type__c                  AS "Doc Type",
      bp.col_bmcrf_doc_balance__c               AS "Balance",
      bp.col_bmcrf_state__c                     AS "State",
      bp.col_bmcrf_detail__c                    AS "Detail",
      bp.col_bmcrf_facturacion_type__c          AS "Billing Type",
      bp.col_bmcrf_product__c                   AS "Product",
      bp.col_bmcrf_harvest__c                   AS "Peak Year",
      bp.col_bmcrf_action__c                    AS "Action",
      bp.col_bmcrf_settlement_exchange_value__c AS "Settlement Exchange Value",
      bp.col_bmcrf_payments_value_to_apply__c   AS "Payment Value To Apply",
      bp.col_bmcrf_isexcuseinterest__c          AS "Excuse interest",
      bp.col_bmcrf_isreadjustment__c            AS "Readjust"
    FROM ${gostSchema}.tbl_gost_stl_balance_producer bp
    WHERE bp.col_bmcrf_stl_daily_action_ticket__c = $1
      AND bp.col_isdeleted IS NOT TRUE
    ORDER BY bp.col_createddate DESC NULLS LAST, bp.col_id
    LIMIT $2 OFFSET $3
  `;
  return getPool().query<BalanceProducerRow>(sql, [ticketId, pageSize, offset]);
};

/** Counts the balance producer rows of the ticket. */
export const countBalanceProducer = (ticketId: string): Promise<QueryResult<CountRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT COUNT(*) AS "total"
    FROM ${gostSchema}.tbl_gost_stl_balance_producer bp
    WHERE bp.col_bmcrf_stl_daily_action_ticket__c = $1
      AND bp.col_isdeleted IS NOT TRUE
  `;
  return getPool().query<CountRow>(sql, [ticketId]);
};

// ---------------------------------------------------------------------------
// Services pending bills
// ---------------------------------------------------------------------------

/** Fetches one page of services pending bill rows of the ticket. */
export const queryServicesPendingBills = (
  ticketId: string,
  pageSize: number,
  offset: number,
): Promise<QueryResult<ServicesPendingBillRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      spb.col_id                       AS "id",
      spb.col_bmcrf_subsidiary__c      AS "Subsidiary",
      spb.col_bmcrf_certificate__c     AS "Certificate (CPG)",
      spb.col_bmcrf_receipt_type__c    AS "Receipt Type",
      spb.col_bmcrf_grain__c           AS "Grain",
      spb.col_bmcrf_harvest__c         AS "Peak Year",
      spb.col_bmcrf_kg_certificates__c AS "Kgs Certificated",
      spb.col_bmcrf_check_in__c        AS "Check In",
      spb.col_bmcrf_exchange__c        AS "Exchange"
    FROM ${gostSchema}.tbl_gost_stl_services_pending_bill spb
    WHERE spb.col_bmcrf_stl_daily_action_ticket__c = $1
      AND spb.col_isdeleted IS NOT TRUE
    ORDER BY spb.col_createddate DESC NULLS LAST, spb.col_id
    LIMIT $2 OFFSET $3
  `;
  return getPool().query<ServicesPendingBillRow>(sql, [ticketId, pageSize, offset]);
};

/** Counts the services pending bill rows of the ticket. */
export const countServicesPendingBills = (ticketId: string): Promise<QueryResult<CountRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT COUNT(*) AS "total"
    FROM ${gostSchema}.tbl_gost_stl_services_pending_bill spb
    WHERE spb.col_bmcrf_stl_daily_action_ticket__c = $1
      AND spb.col_isdeleted IS NOT TRUE
  `;
  return getPool().query<CountRow>(sql, [ticketId]);
};

// ---------------------------------------------------------------------------
// Bill pending freights
// ---------------------------------------------------------------------------

/** Fetches one page of bill pending freight rows of the ticket. */
export const queryBillPendingFreights = (
  ticketId: string,
  pageSize: number,
  offset: number,
): Promise<QueryResult<BillPendingFreightRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      bpf.col_id                  AS "id",
      bpf.col_bmcrf_subsidiary__c AS "Subsidiary",
      bpf.col_bmcrf_cpg__c        AS "Certificate (CPG)",
      bpf.col_bmcrf_tp_receipt__c AS "Receipt Type",
      bpf.col_bmcrf_product__c    AS "Grain",
      bpf.col_bmcrf_harvest__c    AS "Peak Year",
      bpf.col_bmcrf_net_kilos__c  AS "Kgs Certificated",
      bpf.col_bmcrf_check_in__c   AS "Check In",
      bpf.col_bmcrf_exchange__c   AS "Exchange"
    FROM ${gostSchema}.tbl_gost_stl_bill_pending_freights bpf
    WHERE bpf.col_bmcrf_stl_daily_action_ticket__c = $1
      AND bpf.col_isdeleted IS NOT TRUE
    ORDER BY bpf.col_createddate DESC NULLS LAST, bpf.col_id
    LIMIT $2 OFFSET $3
  `;
  return getPool().query<BillPendingFreightRow>(sql, [ticketId, pageSize, offset]);
};

/** Counts the bill pending freight rows of the ticket. */
export const countBillPendingFreights = (ticketId: string): Promise<QueryResult<CountRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT COUNT(*) AS "total"
    FROM ${gostSchema}.tbl_gost_stl_bill_pending_freights bpf
    WHERE bpf.col_bmcrf_stl_daily_action_ticket__c = $1
      AND bpf.col_isdeleted IS NOT TRUE
  `;
  return getPool().query<CountRow>(sql, [ticketId]);
};

// ---------------------------------------------------------------------------
// Unsold stocks
// ---------------------------------------------------------------------------

/** Fetches one page of unsold stock rows of the ticket. */
export const queryUnsoldStocks = (
  ticketId: string,
  pageSize: number,
  offset: number,
): Promise<QueryResult<UnsoldStockRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT
      us.col_id                  AS "id",
      us.col_bmcrf_elevator__c   AS "Elevator",
      us.col_bmcrf_product__c    AS "Product",
      us.col_bmcrf_subtype__c    AS "Subtype",
      us.col_bmcrf_harvest__c    AS "Peak Year",
      us.col_bmcrf_kilos_cert__c AS "Kilos Cert"
    FROM ${gostSchema}.tbl_gost_stl_unsold_stocks us
    WHERE us.col_bmcrf_stl_daily_action_ticket__c = $1
      AND LOWER(COALESCE(us.col_isdeleted::text, 'false')) NOT IN ('true', '1')
    ORDER BY us.col_createddate DESC NULLS LAST, us.col_id
    LIMIT $2 OFFSET $3
  `;
  return getPool().query<UnsoldStockRow>(sql, [ticketId, pageSize, offset]);
};

/** Counts the unsold stock rows of the ticket. */
export const countUnsoldStocks = (ticketId: string): Promise<QueryResult<CountRow>> => {
  const { gostSchema } = getConfig();
  const sql = `
    SELECT COUNT(*) AS "total"
    FROM ${gostSchema}.tbl_gost_stl_unsold_stocks us
    WHERE us.col_bmcrf_stl_daily_action_ticket__c = $1
      AND LOWER(COALESCE(us.col_isdeleted::text, 'false')) NOT IN ('true', '1')
  `;
  return getPool().query<CountRow>(sql, [ticketId]);
};
