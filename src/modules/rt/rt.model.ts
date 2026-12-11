import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type {
  GetRtTicketDetailsResult,
  RtAttachmentDetail,
  RtFilters,
  RtHistoryEntry,
  RtListRow,
  RtOptionFilter,
  RtSortCol,
  RtSortItem,
  RtTicketDetails,
} from "./rt.types.js";

const rtTable = (): string => `${getConfig().gostSchema}.tbl_gost_stl_rt`;

/**
 * One RT ticket for the "Ticket Details" card.
 * Single table: tbl_gost_stl_rt. Columns follow the data team's mapping, in mapping order.
 * Fields with no column yet return NULL (TODO: map when the data team adds them).
 */
export const getRtTicketDetailsModel = async (
  ticketId: string,
): Promise<GetRtTicketDetailsResult> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<RtTicketDetails>(
    `SELECT col_id                                       AS "ticketId",
            col_name                                     AS "ticketNumber",
            col_bmcrf_acopio__c                          AS "collection",
            col_bmcrf_cliente_emisor_name__c             AS "issuerClient",
            col_bmcrf_cliente_receptor_name__c           AS "receiverClient",
            col_bmcrf_condicion_para_recibir__c          AS "conditionForReceivingGoods",
            col_bmcrf_intervino_corredor__c              AS "brokerInvolved",
            col_bmcrf_corredor__c                        AS "broker",
            col_bmcrf_contrato_de_servicio__c            AS "serviceContract",
            col_bmcrf_producto__c                        AS "product",
            col_bmcrf_cosecha__c                         AS "harvest",
            col_bmcrf_gastos_de_flete__c                 AS "freightCharges",
            col_bmcrf_descuento_comercial__c             AS "commercialDiscount",
            col_bmcrf_traslada_servicios_al_receptor__c  AS "transferServicesToReceiver",
            col_bmcrf_kilos_totals_a_transferir__c::text AS "totalKilogramsToTransfer",
            col_createddate                              AS "creationDate",
            col_bmcrf_bu_name__c                         AS "buName",
            col_bmcrf_bu_observation__c                  AS "buObservation",
            col_ownerid                                  AS "assignedEquipment",
            col_bmcrf_assigned_user__c                   AS "assignedUser",
            col_bmcrf_certification_observation__c       AS "certificationObservation",
            col_bmcrf_rt__c                              AS "rt",
            col_bmcrf_j7_d__c                            AS "j7D",
            col_bmcrf_nc__c                              AS "nc",
            col_bmcrf_ri__c                              AS "ri",
            col_bmcrf_estado__c                          AS "status",
            col_bmcrf_control_observation__c             AS "controlObservation"
     FROM   ${gostSchema}.tbl_gost_stl_rt
     WHERE  col_id = $1`,
    [ticketId],
  );

  return result.rows[0] ?? { error: "NOT_FOUND" };
};

/**
 * "Attachment" section of one RT ticket: tbl_gost_attachment rows whose col_parentid is the
 * ticket, newest first. Deleted files are skipped.
 */
export const getRtAttachmentsModel = async (ticketId: string): Promise<RtAttachmentDetail[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<RtAttachmentDetail>(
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
 * "Show History" of one RT ticket: tbl_gost_bmcrf_stl_rt__history rows whose col_parentid
 * is the ticket, newest first (col_seq breaks ties). Unknown ticket → empty list.
 */
export const getRtHistoryModel = async (ticketId: string): Promise<RtHistoryEntry[]> => {
  const { gostSchema } = getConfig();

  const result = await getPool().query<RtHistoryEntry>(
    `SELECT col_createddate   AS "createdDate",
            col_createdbyname AS "createdByName",
            col_action        AS "action"
     FROM   ${gostSchema}.tbl_gost_bmcrf_stl_rt__history
     WHERE  col_parentid = $1
     ORDER  BY col_createddate DESC NULLS LAST, col_seq DESC`,
    [ticketId],
  );

  return result.rows;
};

// ═══ Landing page (get-data / get-filter-options) ═══════════════════════════════

/**
 * API name → DB column (data team mapping).
 * Only these fixed names are ever put into SQL text; user values always go in as $1, $2, ...
 */
const COLUMN: Record<RtSortCol, string> = {
  ticketNumber: "col_name",
  issuerClient: "col_bmcrf_cliente_emisor_name__c",
  team: "col_ownerid",
  assignedUser: "col_bmcrf_assigned_user__c",
  status: "col_bmcrf_estado__c",
  createdDate: "col_createddate",
};

/** Dropdown filter → DB column ("client" is the Customer dropdown = issuing client). */
const FILTER_COLUMN: Record<RtOptionFilter, string> = {
  team: COLUMN.team,
  status: COLUMN.status,
  client: COLUMN.issuerClient,
};

/** Columns returned for each row of the landing table. */
const SELECT_COLUMNS = `
  col_id                             AS "id",
  col_name                           AS "ticketNumber",
  col_bmcrf_cliente_emisor_name__c   AS "issuerClient",
  col_ownerid                        AS "team",
  col_bmcrf_assigned_user__c         AS "assignedUser",
  col_bmcrf_estado__c                AS "status",
  col_createddate                    AS "createdDate"`;

/**
 * Generated tsvector column (GIN-indexed) holding the words of all 6 landing-table columns.
 * Punctuation is turned into spaces in every column, e.g. "RT-000001" → rt, 000001;
 * "S.A." → s, a; the created date is stored as "2026 10 03".
 */
const SEARCH_VECTOR = "col_rt_search_vector";

/** True when the search text has at least one letter or digit (otherwise: no search filter). */
const hasSearchText = (text: string | undefined): text is string => !!text && /[\p{L}\p{N}]/u.test(text);

/**
 * A search that is only a date or year-month ("2026-11-10", "2026/11", "2026.11.10"). The vector
 * stores a row's date as the words "2026 11 10", so such a search must match those words in that
 * order (phraseto_tsquery); with plainto_tsquery "2026-11-10" would also find 2026-10-11.
 */
const DATE_SEARCH = "^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$";

/**
 * Whole-word search, same as RBAC and the payment ticket apps. The search text gets the same
 * cleanup as the vector (punctuation → spaces), then plainto_tsquery ANDs the words (dates: see DATE_SEARCH): any order,
 * any column, case-insensitive, and operators in user input are ignored.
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
 * so e.g. the Team dropdown still lists every team after the user picks one.
 */
export const buildRtWhere = (
  filters: RtFilters,
  ignoreFilter?: RtOptionFilter,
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

const DEFAULT_SORT: RtSortItem[] = [{ col: "createdDate", dir: "desc" }];

/**
 * Builds the ORDER BY clause. No sort chosen → newest first.
 * Empty values go last. col_id is always added at the end so rows with equal values keep
 * the same order on every request (no ticket repeated or skipped between pages).
 */
const buildOrderBy = (sort: RtSortItem[]): string => {
  const sortItems = sort.length ? sort : DEFAULT_SORT;
  const columns = sortItems.map(({ col, dir }) => {
    const direction = dir === "asc" ? "ASC" : "DESC";
    return `${COLUMN[col]} ${direction} NULLS LAST`;
  });
  return `ORDER BY ${columns.join(", ")}, col_id ASC`;
};

/** get-data: one page of RT tickets, plus how many tickets match in total. */
export const getRtListModel = async (
  filters: RtFilters,
  sort: RtSortItem[],
  page: number,
  pageSize: number,
): Promise<{ rows: RtListRow[]; total: number }> => {
  const { where, params } = buildRtWhere(filters);
  const offset = (page - 1) * pageSize;

  // LIMIT and OFFSET take the next two placeholder numbers after the filter values.
  const limitPlaceholder = `$${params.length + 1}`;
  const offsetPlaceholder = `$${params.length + 2}`;

  const rowsQuery = `
    SELECT ${SELECT_COLUMNS}
    FROM   ${rtTable()}
    ${where}
    ${buildOrderBy(sort)}
    LIMIT  ${limitPlaceholder} OFFSET ${offsetPlaceholder}`;

  const countQuery = `
    SELECT COUNT(*) AS total
    FROM   ${rtTable()}
    ${where}`;

  // Both run at the same time, so the response waits only for the slower one.
  const [rowsResult, countResult] = await Promise.all([
    getPool().query<RtListRow>(rowsQuery, [...params, pageSize, offset]),
    getPool().query<{ total: string }>(countQuery, params),
  ]);

  return { rows: rowsResult.rows, total: Number(countResult.rows[0]!.total) };
};

/**
 * get-filter-options: the distinct non-empty values of one dropdown (A–Z), narrowed by every
 * other active filter and the search box, but not by the dropdown's own selection.
 */
export const getRtDistinctModel = async (
  dropdown: RtOptionFilter,
  filters: RtFilters,
): Promise<string[]> => {
  const column = FILTER_COLUMN[dropdown];
  const { where, params } = buildRtWhere(filters, dropdown);

  const query = `
    SELECT DISTINCT ${column} AS value
    FROM   ${rtTable()}
    ${where} AND NULLIF(TRIM(${column}), '') IS NOT NULL
    ORDER  BY value`;

  const result = await getPool().query<{ value: string }>(query, params);
  return result.rows.map((r) => r.value);
};
