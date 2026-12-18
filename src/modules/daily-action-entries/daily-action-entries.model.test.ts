import type { QueryResult } from "pg";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type { DailyActionFilters } from "./daily-action-entries.types.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./daily-action-entries.model.js");

const noFilters: DailyActionFilters = { team: [], status: [], subsidiary: [] };

const TABLE = "gost.tbl_gost_stl_daily_action_ticket";

const SEARCH_RULE =
  "col_daily_action_ticket_search_vector @@ (CASE WHEN $1 ~ '^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$' THEN phraseto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) ELSE plainto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) END)";

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

describe("buildDailyActionWhere", () => {
  it("returns no WHERE clause and no params when there are no filters", () => {
    expect(model.buildDailyActionWhere(noFilters)).toEqual({
      where: "",
      params: [],
    });
  });

  it("numbers placeholders in order and never puts values in the SQL text", () => {
    const { where, params } = model.buildDailyActionWhere({
      team: ["zebraTeam"],
      status: ["Open", "Closed"],
      subsidiary: ["O'Brien; DROP TABLE x"],
      farmerName: "quokka77",
      assignedUser: "walrus99",
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "zebra42",
    });

    expect(where).toContain("col_bmcrf_team__c = ANY($1::text[])");
    expect(where).toContain("col_bmcrf_status__c = ANY($2::text[])");
    expect(where).toContain("col_bmcrf_country_station__c = ANY($3::text[])");
    expect(where).toContain("strpos(lower(col_bmcrf_farmer_name__c), lower($4)) > 0");
    expect(where).toContain("strpos(lower(col_bmcrf_assigned_user__c), lower($5)) > 0");
    expect(where).toContain("col_createdateclone__c >= $6::date");
    expect(where).toContain("col_createdateclone__c <= $7::date");
    expect(where).toContain("col_daily_action_ticket_search_vector @@");
    expect(squash(where)).toContain("CASE WHEN $8 ~");
    for (const value of [
      "zebraTeam",
      "Open",
      "O'Brien",
      "quokka77",
      "walrus99",
      "2026-01-01",
      "2026-12-31",
      "zebra42",
    ]) {
      expect(where).not.toContain(value);
    }
    expect(params).toEqual([
      ["zebraTeam"],
      ["Open", "Closed"],
      ["O'Brien; DROP TABLE x"],
      "quokka77",
      "walrus99",
      "2026-01-01",
      "2026-12-31",
      "zebra42",
    ]);
  });

  it("joins every rule with AND", () => {
    const { where } = model.buildDailyActionWhere({ ...noFilters, team: ["A"], status: ["B"] });

    expect(where).toBe(
      "WHERE col_bmcrf_team__c = ANY($1::text[]) AND col_bmcrf_status__c = ANY($2::text[])",
    );
  });

  it("supports a one-sided date range (to only)", () => {
    const { where, params } = model.buildDailyActionWhere({
      ...noFilters,
      createdDateTo: "2026-06-30",
    });

    expect(where).toContain("col_createdateclone__c <= $1::date");
    expect(where).not.toContain(">=");
    expect(params).toEqual(["2026-06-30"]);
  });

  it("supports a one-sided date range (from only)", () => {
    const { where, params } = model.buildDailyActionWhere({
      ...noFilters,
      createdDateFrom: "2026-06-01",
    });

    expect(where).toContain("col_createdateclone__c >= $1::date");
    expect(where).not.toContain("<=");
    expect(params).toEqual(["2026-06-01"]);
  });

  it("matches free-text filters as a case-insensitive substring with strpos (no LIKE)", () => {
    const { where, params } = model.buildDailyActionWhere({
      ...noFilters,
      assignedUser: "ana",
    });

    expect(where).toBe(
      "WHERE strpos(lower(col_bmcrf_assigned_user__c), lower($1)) > 0",
    );
    expect(where).not.toMatch(/LIKE/i);
    expect(params).toEqual(["ana"]);
  });

  it("passes % and _ in free text through as literal values (strpos has no wildcards)", () => {
    const { where, params } = model.buildDailyActionWhere({
      ...noFilters,
      farmerName: "50%_off",
    });

    expect(where).not.toContain("50%_off");
    expect(where).not.toMatch(/LIKE|ESCAPE/i);
    expect(params).toEqual(["50%_off"]);
  });

  it.each([
    ["undefined", undefined],
    ["empty", ""],
  ])("adds no rule for a %s free-text filter", (_label, value) => {
    const { where, params } = model.buildDailyActionWhere({
      ...noFilters,
      farmerName: value,
      assignedUser: value,
    });

    expect(where).not.toContain("strpos");
    expect(params).toEqual([]);
  });

  it.each(["team", "status", "subsidiary"] as const)(
    "leaves out the %s selection when building that dropdown's own options",
    (dropdown) => {
      const filters = { team: ["T"], status: ["S"], subsidiary: ["C"] };
      const { where, params } = model.buildDailyActionWhere(filters, dropdown);

      expect(params).toHaveLength(2);
      expect(params).not.toContainEqual(filters[dropdown]);
      expect(where).toContain("$2::text[]");
      expect(where).not.toContain("$3");
    },
  );

  it("still applies text boxes, dates and search when ignoring a dropdown", () => {
    const { params } = model.buildDailyActionWhere(
      {
        team: ["T"],
        status: [],
        subsidiary: [],
        farmerName: "F",
        createdDateFrom: "2026-01-01",
        globalSearch: "word",
      },
      "team",
    );

    expect(params).toEqual(["F", "2026-01-01", "word"]);
  });

  it.each([
    ["undefined", undefined],
    ["empty", ""],
    ["punctuation only", " --- !!! "],
    ["whitespace only", "   "],
  ])("adds no search rule for a %s search", (_label, globalSearch) => {
    const { where, params } = model.buildDailyActionWhere({ ...noFilters, globalSearch });

    expect(where).not.toContain("search_vector");
    expect(params).toEqual([]);
  });

  it.each([
    ["a non-latin word", "ñandú"],
    ["a single digit", "7"],
    ["a date", "2026-11-10"],
  ])("searches %s whole-word, with plainto_tsquery or phraseto_tsquery for dates", (_l, text) => {
    const { where, params } = model.buildDailyActionWhere({ ...noFilters, globalSearch: text });

    expect(squash(where)).toContain(SEARCH_RULE);
    expect(params).toEqual([text]);
  });
});

describe("getDailyActionListModel", () => {
  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "25" }])
        : queryResult([{ id: "D1", ticketNumber: "DAT-1" }]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("runs the rows and count queries and returns the total as a number", async () => {
    await expect(model.getDailyActionListModel(noFilters, [], 1, 10)).resolves.toEqual({
      rows: [{ id: "D1", ticketNumber: "DAT-1" }],
      total: 25,
    });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("returns total 0 when the count is '0'", async () => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)") ? queryResult([{ total: "0" }]) : queryResult([]),
    );

    await expect(model.getDailyActionListModel(noFilters, [], 1, 10)).resolves.toEqual({
      rows: [],
      total: 0,
    });
  });

  it("selects every landing column from the GOST_SCHEMA table, the date as text", async () => {
    await model.getDailyActionListModel(noFilters, [], 1, 10);

    const sql = squash(rowsCall()[0]);
    expect(sql).toContain(`FROM ${TABLE}`);
    expect(sql).toContain('col_id AS "id"');
    expect(sql).toContain('col_name AS "ticketNumber"');
    expect(sql).toContain('col_bmcrf_country_station__c AS "subsidiary"');
    expect(sql).toContain('col_bmcrf_farmer_name__c AS "farmerName"');
    expect(sql).toContain('col_createdateclone__c::text AS "createdDate"');
    expect(sql).toContain('col_bmcrf_status__c AS "status"');
    expect(sql).toContain('col_bmcrf_team__c AS "team"');
    expect(sql).toContain('col_bmcrf_assigned_user__c AS "assignedUser"');
    expect(sql).not.toContain("WHERE");
    expect(squash(countCall()[0])).toBe(
      `SELECT COUNT(*) AS total FROM ${TABLE}`,
    );
  });

  it("uses $1/$2 for LIMIT/OFFSET when there are no filters", async () => {
    await model.getDailyActionListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain("LIMIT $1 OFFSET $2");
    expect(rowsCall()[1]).toEqual([10, 0]);
    expect(countCall()[1]).toEqual([]);
  });

  it("puts LIMIT/OFFSET after the filter params and computes the offset", async () => {
    await model.getDailyActionListModel(
      { ...noFilters, team: ["A"], farmerName: "quokka77", globalSearch: "zebra42" },
      [],
      3,
      20,
    );

    const sql = squash(rowsCall()[0]);
    expect(sql).toContain("LIMIT $4 OFFSET $5");
    expect(sql).not.toContain("quokka77");
    expect(sql).not.toContain("zebra42");
    expect(rowsCall()[1]).toEqual([["A"], "quokka77", "zebra42", 20, 40]);
    // The count uses the same filter, without paging.
    expect(countCall()[1]).toEqual([["A"], "quokka77", "zebra42"]);
    expect(squash(countCall()[0])).toContain(
      "WHERE col_bmcrf_team__c = ANY($1::text[])",
    );
    expect(squash(countCall()[0])).not.toContain("LIMIT");
  });

  it("sorts newest first by default, with col_id as a tiebreaker", async () => {
    await model.getDailyActionListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_createdateclone__c DESC NULLS LAST, col_id ASC",
    );
    expect(squash(countCall()[0])).not.toContain("ORDER BY");
  });

  it("maps sort columns to their DB columns in the given order", async () => {
    await model.getDailyActionListModel(
      noFilters,
      [
        { col: "farmerName", dir: "asc" },
        { col: "ticketNumber", dir: "desc" },
        { col: "assignedUser", dir: "asc" },
      ],
      1,
      10,
    );

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_bmcrf_farmer_name__c ASC NULLS LAST, col_name DESC NULLS LAST, col_bmcrf_assigned_user__c ASC NULLS LAST, col_id ASC",
    );
  });

  it.each([
    ["ticketNumber", "col_name"],
    ["subsidiary", "col_bmcrf_country_station__c"],
    ["farmerName", "col_bmcrf_farmer_name__c"],
    ["createdDate", "col_createdateclone__c"],
    ["status", "col_bmcrf_status__c"],
    ["team", "col_bmcrf_team__c"],
    ["assignedUser", "col_bmcrf_assigned_user__c"],
  ] as const)("sorts %s by %s", async (col, column) => {
    await model.getDailyActionListModel(noFilters, [{ col, dir: "asc" }], 1, 10);

    expect(squash(rowsCall()[0])).toContain(`ORDER BY ${column} ASC NULLS LAST, col_id ASC`);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getDailyActionListModel(noFilters, [], 1, 10)).rejects.toThrow("db down");
  });
});

describe("getDailyActionDistinctModel", () => {
  it.each([
    ["team", "col_bmcrf_team__c"],
    ["status", "col_bmcrf_status__c"],
    ["subsidiary", "col_bmcrf_country_station__c"],
  ] as const)("lists distinct non-empty %s values A–Z", async (dropdown, column) => {
    query.mockResolvedValue(queryResult([{ value: "A" }, { value: "B" }]));

    await expect(model.getDailyActionDistinctModel(dropdown, noFilters)).resolves.toEqual([
      "A",
      "B",
    ]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toBe(
      `SELECT DISTINCT ${column} AS value FROM ${TABLE} WHERE NULLIF(TRIM(${column}), '') IS NOT NULL ORDER BY value`,
    );
    expect(params).toEqual([]);
  });

  it("returns an empty list when nothing matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getDailyActionDistinctModel("team", noFilters)).resolves.toEqual([]);
  });

  it("is narrowed by the other filters but not by its own", async () => {
    query.mockResolvedValue(queryResult([]));

    await model.getDailyActionDistinctModel("status", {
      team: ["T"],
      status: ["S"],
      subsidiary: [],
      assignedUser: "walrus99",
      globalSearch: "zebra42",
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(params).toEqual([["T"], "walrus99", "zebra42"]);
    expect(squash(sql)).not.toContain("col_bmcrf_status__c = ANY");
    expect(squash(sql)).toContain("col_bmcrf_team__c = ANY($1::text[])");
    expect(String(sql)).not.toContain("walrus99");
    expect(String(sql)).not.toContain("zebra42");
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getDailyActionDistinctModel("team", noFilters)).rejects.toThrow("db down");
  });
});

describe("ticket queries", () => {
  beforeEach(() => {
    query.mockResolvedValue(queryResult([]));
  });

  it("queryTicketExists checks col_id with a bound param", async () => {
    const result = queryResult([{ "?column?": 1 }]);
    query.mockResolvedValue(result);

    await expect(model.queryTicketExists("zebra42")).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toBe(
      `SELECT 1 FROM ${TABLE} t WHERE t.col_id = $1`,
    );
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("queryTicketDetails returns one ticket with the date as text", async () => {
    const result = queryResult([{ id: "D1" }]);
    query.mockResolvedValue(result);

    await expect(model.queryTicketDetails("zebra42")).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    const s = squash(sql);
    expect(s).toContain(
      `FROM ${TABLE} t WHERE t.col_id = $1 LIMIT 1`,
    );
    expect(s).toContain('t.col_id AS "id"');
    expect(s).toContain('t.col_name AS "Ticket Number"');
    expect(s).toContain('t.col_createdateclone__c::text AS "Date"');
    expect(s).toContain('t.col_bmcrf_assigned_user__c AS "Assigned User"');
    expect(s).toContain('t.col_bmcrf_approval_submitted_on__c AS "Approval Submitted On"');
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("getAttachmentsModel returns the attachments of the ticket, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "A1" }]));

    await expect(model.getAttachmentsModel("zebra42")).resolves.toEqual([{ attachmentId: "A1" }]);

    const [sql, params] = query.mock.calls[0]!;
    const s = squash(sql);
    expect(s).toContain(
      "FROM gost.tbl_gost_attachment a WHERE a.col_parentid = $1",
    );
    expect(s).toContain('a.col_bodylength::float8 AS "size"');
    expect(s).toContain('a.col_s3relativepath AS "relativePath"');
    expect(s).toContain(
      "ORDER BY COALESCE(a.col_createddate, a.col_created_at) DESC NULLS LAST, a.col_id",
    );
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("getAttachmentsModel returns an empty list when there are none", async () => {
    await expect(model.getAttachmentsModel("T1")).resolves.toEqual([]);
  });

  it("queryHistory reads the history table newest first", async () => {
    await model.queryHistory("zebra42");

    const [sql, params] = query.mock.calls[0]!;
    const s = squash(sql);
    expect(s).toContain(
      "FROM gost.tbl_gost_stl_daily_action_ticket__history h WHERE h.col_parentid = $1",
    );
    expect(s).toContain("ORDER BY h.col_createddate DESC NULLS LAST, h.col_seq DESC NULLS LAST");
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it.each([
    ["queryTicketExists", model.queryTicketExists],
    ["queryTicketDetails", model.queryTicketDetails],
    ["getAttachmentsModel", model.getAttachmentsModel],
    ["queryHistory", model.queryHistory],
  ] as const)("%s propagates a DB error", async (_name, fn) => {
    query.mockRejectedValue(new Error("db down"));

    await expect(fn("T1")).rejects.toThrow("db down");
  });
});

type PageQuery = (ticketId: string, pageSize: number, offset: number) => Promise<QueryResult>;
type CountQuery = (ticketId: string) => Promise<QueryResult>;

/** The five drill-down sections: page query, count query, table + alias. */
const SECTIONS: [string, PageQuery, CountQuery, string, string][] = [
  [
    "authorization sales outstanding",
    model.queryAuthorizationSalesOutstanding,
    model.countAuthorizationSalesOutstanding,
    "gost.tbl_gost_stl_authorization_sales_outstanding",
    "aso",
  ],
  [
    "balance producer",
    model.queryBalanceProducer,
    model.countBalanceProducer,
    "gost.tbl_gost_stl_balance_producer",
    "bp",
  ],
  [
    "services pending bills",
    model.queryServicesPendingBills,
    model.countServicesPendingBills,
    "gost.tbl_gost_stl_services_pending_bill",
    "spb",
  ],
  [
    "bill pending freights",
    model.queryBillPendingFreights,
    model.countBillPendingFreights,
    "gost.tbl_gost_stl_bill_pending_freights",
    "bpf",
  ],
  [
    "unsold stocks",
    model.queryUnsoldStocks,
    model.countUnsoldStocks,
    "gost.tbl_gost_stl_unsold_stocks",
    "us",
  ],
];

describe.each(SECTIONS)("%s queries", (_name, pageQuery, countQuery, table, alias) => {
  const where = `FROM ${table} ${alias} WHERE ${alias}.col_bmcrf_stl_daily_action_ticket__c = $1`;

  it("pages the ticket's rows with bound LIMIT/OFFSET and a stable order", async () => {
    const result = queryResult([{ id: "R1" }]);
    query.mockResolvedValue(result);

    await expect(pageQuery("zebra42", 10, 20)).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    const s = squash(sql);
    expect(s).toContain(`${alias}.col_id AS "id"`);
    expect(s).toContain(where);
    expect(s).toContain(
      `ORDER BY ${alias}.col_createddate DESC NULLS LAST, ${alias}.col_id LIMIT $2 OFFSET $3`,
    );
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42", 10, 20]);
  });

  it("counts the same rows (no paging)", async () => {
    const result = queryResult([{ total: "3" }]);
    query.mockResolvedValue(result);

    await expect(countQuery("zebra42")).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toBe(`SELECT COUNT(*) AS "total" ${where}`);
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(pageQuery("T1", 10, 0)).rejects.toThrow("db down");
    await expect(countQuery("T1")).rejects.toThrow("db down");
  });
});
