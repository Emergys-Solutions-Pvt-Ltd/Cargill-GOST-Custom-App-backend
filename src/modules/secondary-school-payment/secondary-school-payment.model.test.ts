import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type { SecTicketFilters } from "./secondary-school-payment.types.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./secondary-school-payment.model.js");

const noFilters: SecTicketFilters = { team: [], status: [], beneficiary: [] };

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

const SEARCH_RULE =
  "col_pendiente_secundaria_search_vector @@ (CASE WHEN $1 ~ '^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$' THEN phraseto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) ELSE plainto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) END)";

describe("buildSecTicketWhere", () => {
  it("returns no WHERE clause and no params when there are no filters", () => {
    expect(model.buildSecTicketWhere(noFilters)).toEqual({
      where: "",
      params: [],
    });
  });

  it("numbers placeholders in order and never puts values in the SQL text", () => {
    const { where, params } = model.buildSecTicketWhere({
      team: ["Team zebra42"],
      status: ["Open", "Closed"],
      beneficiary: ["O'Brien; DROP TABLE x"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "quokka77",
    });

    expect(where).toContain("col_bmcrf_sec_equipo__c = ANY($1::text[])");
    expect(where).toContain("col_bmcrf_sec_estado__c = ANY($2::text[])");
    expect(where).toContain("col_bmcrf_secpp_beneficiario__c = ANY($3::text[])");
    expect(where).toContain("col_createddate >= $4::date");
    expect(where).toContain("col_createddate < $5::date + 1");
    expect(where).toContain("col_pendiente_secundaria_search_vector @@");
    expect(where).toContain("CASE WHEN $6 ~");
    for (const value of ["zebra42", "O'Brien", "DROP TABLE", "2026-01-01", "2026-12-31"]) {
      expect(where).not.toContain(value);
    }
    expect(where).not.toContain("quokka77");
    expect(params).toEqual([
      ["Team zebra42"],
      ["Open", "Closed"],
      ["O'Brien; DROP TABLE x"],
      "2026-01-01",
      "2026-12-31",
      "quokka77",
    ]);
  });

  it("passes a multi-select as one array param", () => {
    const { params } = model.buildSecTicketWhere({ ...noFilters, status: ["A", "B", "C"] });

    expect(params).toEqual([["A", "B", "C"]]);
  });

  it("joins every rule with AND", () => {
    const { where } = model.buildSecTicketWhere({ ...noFilters, team: ["A"], status: ["B"] });

    expect(where).toBe(
      "WHERE col_bmcrf_sec_equipo__c = ANY($1::text[]) AND col_bmcrf_sec_estado__c = ANY($2::text[])",
    );
  });

  it("filters the date range on col_createddate (not the displayed clone date), whole 'to' day included", () => {
    const { where } = model.buildSecTicketWhere({
      ...noFilters,
      createdDateFrom: "2026-03-01",
      createdDateTo: "2026-03-31",
    });

    expect(where).toBe(
      "WHERE col_createddate >= $1::date AND col_createddate < $2::date + 1",
    );
    expect(where).not.toContain("createddate_clone");
  });

  it("supports a 'to'-only date range", () => {
    const { where, params } = model.buildSecTicketWhere({
      ...noFilters,
      createdDateTo: "2026-06-30",
    });

    expect(where).toContain("col_createddate < $1::date + 1");
    expect(where).not.toContain(">=");
    expect(params).toEqual(["2026-06-30"]);
  });

  it("supports a 'from'-only date range", () => {
    const { where, params } = model.buildSecTicketWhere({
      ...noFilters,
      createdDateFrom: "2026-06-01",
    });

    expect(where).toContain("col_createddate >= $1::date");
    expect(where).not.toContain("<");
    expect(params).toEqual(["2026-06-01"]);
  });

  it.each(["team", "status", "beneficiary"] as const)(
    "leaves out the %s selection when building that dropdown's own options",
    (dropdown) => {
      const filters: SecTicketFilters = { team: ["T"], status: ["S"], beneficiary: ["B"] };
      const { where, params } = model.buildSecTicketWhere(filters, dropdown);

      expect(params).toHaveLength(2);
      expect(params).not.toContainEqual(filters[dropdown]);
      expect(where).toContain("$2");
      expect(where).not.toContain("$3");
    },
  );

  it("keeps the dates and search when a dropdown's own selection is left out", () => {
    const { params } = model.buildSecTicketWhere(
      { ...noFilters, team: ["T"], createdDateFrom: "2026-01-01", globalSearch: "x" },
      "team",
    );

    expect(params).toEqual(["2026-01-01", "x"]);
  });

  it.each([
    ["undefined", undefined],
    ["empty", ""],
    ["whitespace only", "   "],
    ["punctuation only", " --- !!! "],
  ])("adds no search rule for a %s search", (_label, globalSearch) => {
    const { where, params } = model.buildSecTicketWhere({ ...noFilters, globalSearch });

    expect(where).not.toContain("search_vector");
    expect(params).toEqual([]);
  });

  it.each([
    ["accented letters", "ñandú"],
    ["digits only", "000010"],
    ["a date", "2026-11-10"],
    ["tsquery operators", "a & !b | c:*"],
  ])("adds the whole-word search rule for %s, value bound as $1", (_label, globalSearch) => {
    const { where, params } = model.buildSecTicketWhere({ ...noFilters, globalSearch });

    expect(squash(where)).toBe(`WHERE ${SEARCH_RULE}`);
    expect(params).toEqual([globalSearch]);
  });
});

describe("getSecTicketsModel", () => {
  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "25" }])
        : queryResult([{ id: "S1", ticketNumber: "PSE-1" }]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("returns the page of rows and the total as a number", async () => {
    await expect(model.getSecTicketsModel(noFilters, [], 1, 10)).resolves.toEqual({
      rows: [{ id: "S1", ticketNumber: "PSE-1" }],
      total: 25,
    });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("selects from the GOST_SCHEMA table, the displayed date as text", async () => {
    await model.getSecTicketsModel(noFilters, [], 1, 10);

    const sql = squash(rowsCall()[0]);
    expect(sql).toContain("FROM gost.tbl_gost_stl_pendiente_secundaria");
    expect(sql).toContain('col_bmcrf_secpp_createddate_clone__c::text AS "createdDate"');
    expect(sql).toContain('col_id AS "id"');
    expect(sql).toContain('col_bmcrf_secpp_corredor__c AS "broker"');
    expect(sql).toContain('col_bmcrf_secpp_usuario_asignado__c AS "assignedUser"');
    expect(sql).not.toContain("WHERE");
    expect(squash(countCall()[0])).toBe(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_pendiente_secundaria",
    );
  });

  it("uses $1/$2 for LIMIT/OFFSET when there are no filters", async () => {
    await model.getSecTicketsModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain("LIMIT $1 OFFSET $2");
    expect(rowsCall()[1]).toEqual([10, 0]);
    expect(countCall()[1]).toEqual([]);
  });

  it("puts LIMIT/OFFSET after the filter params and computes the offset", async () => {
    await model.getSecTicketsModel(
      { ...noFilters, team: ["A"], beneficiary: ["B"], globalSearch: "x" },
      [],
      3,
      20,
    );

    expect(squash(rowsCall()[0])).toContain("LIMIT $4 OFFSET $5");
    expect(rowsCall()[1]).toEqual([["A"], ["B"], "x", 20, 40]);
    // The count uses the same filter, without paging.
    expect(countCall()[1]).toEqual([["A"], ["B"], "x"]);
    expect(squash(countCall()[0])).toContain(
      "WHERE col_bmcrf_sec_equipo__c",
    );
    expect(squash(countCall()[0])).not.toContain("LIMIT");
  });

  it("sorts newest first by default, with col_id as a tiebreaker", async () => {
    await model.getSecTicketsModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_bmcrf_secpp_createddate_clone__c DESC NULLS LAST, col_id ASC",
    );
  });

  it("maps sort columns to their DB columns in the given order", async () => {
    await model.getSecTicketsModel(
      noFilters,
      [
        { col: "beneficiary", dir: "asc" },
        { col: "ticketNumber", dir: "desc" },
        { col: "team", dir: "asc" },
      ],
      1,
      10,
    );

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_bmcrf_secpp_beneficiario__c ASC NULLS LAST, col_name DESC NULLS LAST, col_bmcrf_sec_equipo__c ASC NULLS LAST, col_id ASC",
    );
  });

  it.each([
    ["ticketNumber", "col_name"],
    ["broker", "col_bmcrf_secpp_corredor__c"],
    ["beneficiary", "col_bmcrf_secpp_beneficiario__c"],
    ["createdDate", "col_bmcrf_secpp_createddate_clone__c"],
    ["status", "col_bmcrf_sec_estado__c"],
    ["team", "col_bmcrf_sec_equipo__c"],
    ["assignedUser", "col_bmcrf_secpp_usuario_asignado__c"],
  ] as const)("sorts %s by %s", async (col, column) => {
    await model.getSecTicketsModel(noFilters, [{ col, dir: "asc" }], 1, 10);

    expect(squash(rowsCall()[0])).toContain(`ORDER BY ${column} ASC NULLS LAST, col_id ASC`);
  });

  it("parses a zero count", async () => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)") ? queryResult([{ total: "0" }]) : queryResult([]),
    );

    await expect(model.getSecTicketsModel(noFilters, [], 5, 10)).resolves.toEqual({
      rows: [],
      total: 0,
    });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getSecTicketsModel(noFilters, [], 1, 10)).rejects.toThrow("db down");
  });
});

describe("getSecTicketDistinctModel", () => {
  it.each([
    ["team", "col_bmcrf_sec_equipo__c"],
    ["status", "col_bmcrf_sec_estado__c"],
    ["beneficiary", "col_bmcrf_secpp_beneficiario__c"],
  ] as const)("lists distinct non-empty %s values A–Z", async (dropdown, column) => {
    query.mockResolvedValue(queryResult([{ value: "A" }, { value: "B" }]));

    await expect(model.getSecTicketDistinctModel(dropdown, noFilters)).resolves.toEqual(["A", "B"]);

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toContain(`SELECT DISTINCT ${column} AS value`);
    expect(sql).toContain("FROM gost.tbl_gost_stl_pendiente_secundaria");
    expect(sql).toContain(
      `WHERE NULLIF(TRIM(${column}), '') IS NOT NULL`,
    );
    expect(sql).toContain("ORDER BY value");
  });

  it("is narrowed by the other filters but not by its own", async () => {
    query.mockResolvedValue(queryResult([]));

    await model.getSecTicketDistinctModel("status", {
      team: ["T"],
      status: ["S"],
      beneficiary: [],
      globalSearch: "zebra42",
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(params).toEqual([["T"], "zebra42"]);
    expect(squash(sql)).not.toContain("col_bmcrf_sec_estado__c = ANY");
    expect(squash(sql)).not.toContain("zebra42");
  });

  it("returns an empty list when nothing matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getSecTicketDistinctModel("team", noFilters)).resolves.toEqual([]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getSecTicketDistinctModel("team", noFilters)).rejects.toThrow("db down");
  });
});

describe("detail queries", () => {
  beforeEach(() => {
    query.mockResolvedValue(queryResult([]));
  });

  it("querySspTicketDetail matches col_id with a bound param", async () => {
    const result = queryResult([{ ticketId: "S1" }]);
    query.mockResolvedValue(result);

    await expect(model.querySspTicketDetail("zebra42")).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_pendiente_secundaria t WHERE t.col_id = $1 LIMIT 1",
    );
    expect(squash(sql)).toContain('t.col_id AS "ticketId"');
    expect(squash(sql)).toContain('t.col_name AS "Ticket Number"');
    expect(squash(sql)).toContain('t.col_bmcrf_sec_last_paying_user__c AS "Last Paid User"');
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("getAttachmentsModel returns the attachments of the ticket, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "A1" }]));

    await expect(model.getAttachmentsModel("zebra42")).resolves.toEqual([{ attachmentId: "A1" }]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_attachment WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain('col_bodylength::double precision AS "size"');
    expect(squash(sql)).toContain('col_download_count AS "downloadCount"');
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("getAttachmentViewLogsModel reads the view logs of the ticket's attachments, newest first", async () => {
    const logs = [{ attachmentId: "A1", userName: "u", viewedAt: "2026-01-01T00:00:00" }];
    query.mockResolvedValue(queryResult(logs));

    await expect(model.getAttachmentViewLogsModel("zebra42")).resolves.toEqual(logs);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain('to_json(col_viewed_at) AS "viewedAt"');
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_attachment_view_logs WHERE col_attachment_id IN ( SELECT col_id FROM gost.tbl_gost_attachment WHERE col_parentid = $1 )",
    );
    expect(squash(sql)).toContain("ORDER BY col_viewed_at DESC");
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("querySspElevatorDetails pages with bound LIMIT/OFFSET, stable order", async () => {
    const result = queryResult([{ elevatorDetailId: "E1" }]);
    query.mockResolvedValue(result);

    await expect(model.querySspElevatorDetails("zebra42", 10, 20)).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_payment_secundaria_ticket s WHERE s.col_secpen_bmcrf_stl_payment_sec__c = $1",
    );
    expect(squash(sql)).toContain("ORDER BY s.col_createddate DESC, s.col_id LIMIT $2 OFFSET $3");
    expect(squash(sql)).toContain('s.col_id AS "elevatorDetailId"');
    expect(squash(sql)).toContain('s.col_secpen_vendedor__c AS "Seller"');
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42", 10, 20]);
  });

  it("countSspElevatorDetails counts the elevator rows of one ticket", async () => {
    const result = queryResult([{ total: "3" }]);
    query.mockResolvedValue(result);

    await expect(model.countSspElevatorDetails("zebra42")).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toBe(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_payment_secundaria_ticket s WHERE s.col_secpen_bmcrf_stl_payment_sec__c = $1",
    );
    expect(params).toEqual(["zebra42"]);
  });

  it("querySspTicketHistory reads the history table newest first", async () => {
    await model.querySspTicketHistory("zebra42");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_pendiente_secundaria__history h WHERE h.col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY h.col_createddate DESC, h.col_seq DESC");
    expect(squash(sql)).toContain('h.col_historyid AS "historyId"');
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it.each([
    ["querySspTicketDetail", () => model.querySspTicketDetail("S1")],
    ["getAttachmentsModel", () => model.getAttachmentsModel("S1")],
    ["getAttachmentViewLogsModel", () => model.getAttachmentViewLogsModel("S1")],
    ["querySspElevatorDetails", () => model.querySspElevatorDetails("S1", 10, 0)],
    ["countSspElevatorDetails", () => model.countSspElevatorDetails("S1")],
    ["querySspTicketHistory", () => model.querySspTicketHistory("S1")],
  ])("%s propagates a DB error", async (_name, run) => {
    query.mockRejectedValue(new Error("db down"));

    await expect(run()).rejects.toThrow("db down");
  });
});
