import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type { LsgFilters } from "./lsg.types.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./lsg.model.js");

const noFilters: LsgFilters = { team: [], status: [], client: [] };

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

describe("buildLsgWhere", () => {
  it("returns no WHERE clause and no params when there are no filters", () => {
    expect(model.buildLsgWhere(noFilters)).toEqual({
      where: "",
      params: [],
    });
  });

  it("numbers placeholders in order and never puts values in the SQL text", () => {
    const { where, params } = model.buildLsgWhere({
      team: ["Team A"],
      status: ["Open", "Closed"],
      client: ["O'Brien; DROP TABLE x"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "zebra42",
    });

    expect(where).toContain("col_ownerid = ANY($1::text[])");
    expect(where).toContain("col_bmcrf_estado__c = ANY($2::text[])");
    expect(where).toContain("col_bmcrf_farmer_name__c = ANY($3::text[])");
    expect(where).toContain("col_bmcrf_createddate_clone__c >= $4::date");
    expect(where).toContain("col_bmcrf_createddate_clone__c <= $5::date");
    expect(where).toContain("col_lsg_search_vector @@");
    expect(where).not.toContain("O'Brien");
    expect(where).not.toContain("zebra42");
    expect(params).toEqual([
      ["Team A"],
      ["Open", "Closed"],
      ["O'Brien; DROP TABLE x"],
      "2026-01-01",
      "2026-12-31",
      "zebra42",
    ]);
  });

  it("joins every rule with AND", () => {
    const { where } = model.buildLsgWhere({ ...noFilters, team: ["A"], status: ["B"] });

    expect(where).toBe(
      "WHERE col_ownerid = ANY($1::text[]) AND col_bmcrf_estado__c = ANY($2::text[])",
    );
  });

  it("supports a one-sided date range", () => {
    const { where, params } = model.buildLsgWhere({ ...noFilters, createdDateTo: "2026-06-30" });

    expect(where).toContain("col_bmcrf_createddate_clone__c <= $1::date");
    expect(where).not.toContain(">=");
    expect(params).toEqual(["2026-06-30"]);
  });

  it.each(["team", "status", "client"] as const)(
    "leaves out the %s selection when building that dropdown's own options",
    (dropdown) => {
      const filters = { team: ["T"], status: ["S"], client: ["C"] };
      const { params } = model.buildLsgWhere(filters, dropdown);

      expect(params).toHaveLength(2);
      expect(params).not.toContainEqual(filters[dropdown]);
    },
  );

  it.each([
    ["undefined", undefined],
    ["empty", ""],
    ["punctuation only", " --- !!! "],
  ])("adds no search rule for a %s search", (_label, globalSearch) => {
    const { where, params } = model.buildLsgWhere({ ...noFilters, globalSearch });

    expect(where).not.toContain("search_vector");
    expect(params).toEqual([]);
  });

  it("searches whole words with plainto_tsquery, and dates as a phrase", () => {
    const { where } = model.buildLsgWhere({ ...noFilters, globalSearch: "ñandú" });

    expect(squash(where)).toContain(
      "col_lsg_search_vector @@ (CASE WHEN $1 ~ '^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$' THEN phraseto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) ELSE plainto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) END)",
    );
  });
});

describe("getLsgListModel", () => {
  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "25" }])
        : queryResult([{ id: "L1", ticketNumber: "LSG-1" }]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("returns the page of rows and the total as a number", async () => {
    await expect(model.getLsgListModel(noFilters, [], 1, 10)).resolves.toEqual({
      rows: [{ id: "L1", ticketNumber: "LSG-1" }],
      total: 25,
    });
  });

  it("selects from the GOST_SCHEMA table, dates as text", async () => {
    await model.getLsgListModel(noFilters, [], 1, 10);

    const sql = squash(rowsCall()[0]);
    expect(sql).toContain("FROM gost.tbl_gost_stl_lsg");
    expect(sql).toContain('col_bmcrf_createddate_clone__c::text AS "createdDate"');
    expect(sql).not.toContain("WHERE");
  });

  it("puts LIMIT/OFFSET after the filter params and computes the offset", async () => {
    await model.getLsgListModel({ ...noFilters, team: ["A"], globalSearch: "x" }, [], 3, 20);

    expect(squash(rowsCall()[0])).toContain("LIMIT $3 OFFSET $4");
    expect(rowsCall()[1]).toEqual([["A"], "x", 20, 40]);
    // The count uses the same filter, without paging.
    expect(countCall()[1]).toEqual([["A"], "x"]);
    expect(squash(countCall()[0])).toContain("WHERE col_ownerid");
  });

  it("sorts newest first by default, with col_id as a tiebreaker", async () => {
    await model.getLsgListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_bmcrf_createddate_clone__c DESC NULLS LAST, col_id ASC",
    );
  });

  it("maps sort columns to their DB columns in the given order", async () => {
    await model.getLsgListModel(
      noFilters,
      [
        { col: "customer", dir: "asc" },
        { col: "ticketNumber", dir: "desc" },
      ],
      1,
      10,
    );

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_bmcrf_farmer_name__c ASC NULLS LAST, col_name DESC NULLS LAST, col_id ASC",
    );
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getLsgListModel(noFilters, [], 1, 10)).rejects.toThrow("db down");
  });
});

describe("getLsgDistinctModel", () => {
  it.each([
    ["team", "col_ownerid"],
    ["status", "col_bmcrf_estado__c"],
    ["client", "col_bmcrf_farmer_name__c"],
  ] as const)("lists distinct non-empty %s values A–Z", async (dropdown, column) => {
    query.mockResolvedValue(queryResult([{ value: "A" }, { value: "B" }]));

    await expect(model.getLsgDistinctModel(dropdown, noFilters)).resolves.toEqual(["A", "B"]);

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toContain(`SELECT DISTINCT ${column} AS value`);
    expect(sql).toContain(`WHERE NULLIF(TRIM(${column}), '') IS NOT NULL`);
    expect(sql).toContain("ORDER BY value");
  });

  it("is narrowed by the other filters but not by its own", async () => {
    query.mockResolvedValue(queryResult([]));

    await model.getLsgDistinctModel("status", { team: ["T"], status: ["S"], client: [] });

    expect(query.mock.calls[0]![1]).toEqual([["T"]]);
  });
});

describe("detail queries", () => {
  beforeEach(() => {
    query.mockResolvedValue(queryResult([]));
  });

  it("queryLsgDetail matches col_id exactly with a bound param", async () => {
    await model.queryLsgDetail("DEMOLSG1");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_lsg l WHERE l.col_id = $1");
    expect(params).toEqual(["DEMOLSG1"]);
  });

  it("getAttachmentsModel returns the attachments, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "A1" }]));

    await expect(model.getAttachmentsModel("DEMOLSG1")).resolves.toEqual([{ attachmentId: "A1" }]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_attachment WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(params).toEqual(["DEMOLSG1"]);
  });

  it("queryLsgHistory reads the history table newest first", async () => {
    await model.queryLsgHistory("DEMOLSG1");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_bmcrf_stl_lsg__history h WHERE h.col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY h.col_createddate DESC, h.col_seq DESC");
    expect(params).toEqual(["DEMOLSG1"]);
  });

  it("queryLsgStockpiling pages with bound LIMIT/OFFSET and a stable order", async () => {
    await model.queryLsgStockpiling("DEMOLSG1", 10, 20);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("ORDER BY ll.col_name, ll.col_id LIMIT $2 OFFSET $3");
    expect(params).toEqual(["DEMOLSG1", 10, 20]);
  });

  it("countLsgStockpiling counts the lines of one LSG", async () => {
    await model.countLsgStockpiling("DEMOLSG1");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_lsg_line ll WHERE ll.col_bmcrf_stl_lsg__c = $1",
    );
    expect(params).toEqual(["DEMOLSG1"]);
  });

  it("queryLsgFarmerBankAccounts returns all 15 accounts", async () => {
    await model.queryLsgFarmerBankAccounts("DEMOLSG1");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("WHERE l.col_id = $1");
    expect(String(sql).match(/AS "Bank Account \d+"/g)).toHaveLength(15);
    expect(params).toEqual(["DEMOLSG1"]);
  });
});
