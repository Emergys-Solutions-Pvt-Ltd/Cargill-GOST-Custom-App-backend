import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type { BillingFilters, BillingSortCol } from "./billing.types.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./billing.model.js");

const noFilters: BillingFilters = { team: [], status: [], client: [] };

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

const SEARCH_RULE =
  "col_facturacion_search_vector @@ (CASE WHEN $1 ~ '^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$' THEN phraseto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) ELSE plainto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) END)";

describe("buildBillingWhere", () => {
  it("returns no WHERE clause and no params when there are no filters", () => {
    expect(model.buildBillingWhere(noFilters)).toEqual({
      where: "",
      params: [],
    });
  });

  it("numbers placeholders in order and never puts values in the SQL text", () => {
    const { where, params } = model.buildBillingWhere({
      team: ["zebraTeam42"],
      status: ["Open", "Closed"],
      client: ["O'Brien; DROP TABLE x"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "zebra42",
    });

    expect(where).toContain("col_ownerid = ANY($1::text[])");
    expect(where).toContain("col_stl_estado__c = ANY($2::text[])");
    expect(where).toContain("col_stl_farmer_name__c = ANY($3::text[])");
    expect(where).toContain("col_createddate >= $4::date");
    expect(where).toContain("col_createddate < $5::date + 1");
    expect(where).toContain("col_facturacion_search_vector @@ (CASE WHEN $6 ~");
    for (const value of ["zebraTeam42", "Open", "O'Brien", "DROP TABLE", "2026-", "zebra42"]) {
      expect(where).not.toContain(value);
    }
    expect(params).toEqual([
      ["zebraTeam42"],
      ["Open", "Closed"],
      ["O'Brien; DROP TABLE x"],
      "2026-01-01",
      "2026-12-31",
      "zebra42",
    ]);
  });

  it("joins every rule with AND", () => {
    const { where } = model.buildBillingWhere({ ...noFilters, team: ["A"], status: ["B"] });

    expect(where).toBe(
      "WHERE col_ownerid = ANY($1::text[]) AND col_stl_estado__c = ANY($2::text[])",
    );
  });

  it("supports a from-only date range", () => {
    const { where, params } = model.buildBillingWhere({
      ...noFilters,
      createdDateFrom: "2026-06-01",
    });

    expect(where).toBe("WHERE col_createddate >= $1::date");
    expect(params).toEqual(["2026-06-01"]);
  });

  it("supports a to-only date range that includes the whole day", () => {
    const { where, params } = model.buildBillingWhere({
      ...noFilters,
      createdDateTo: "2026-06-30",
    });

    expect(where).toBe("WHERE col_createddate < $1::date + 1");
    expect(params).toEqual(["2026-06-30"]);
  });

  it.each(["team", "status", "client"] as const)(
    "leaves out the %s selection when building that dropdown's own options",
    (dropdown) => {
      const filters = { team: ["T"], status: ["S"], client: ["C"] };
      const { where, params } = model.buildBillingWhere(filters, dropdown);

      expect(params).toHaveLength(2);
      expect(params).not.toContainEqual(filters[dropdown]);
      expect(where).toContain("$2::text[]");
      expect(where).not.toContain("$3");
    },
  );

  it("keeps date and search filters when ignoring a dropdown", () => {
    const { params } = model.buildBillingWhere(
      { ...noFilters, status: ["S"], createdDateFrom: "2026-01-01", globalSearch: "abc" },
      "status",
    );

    expect(params).toEqual(["2026-01-01", "abc"]);
  });

  it.each([
    ["undefined", undefined],
    ["empty", ""],
    ["punctuation only", " --- !!! "],
    ["whitespace only", "   "],
  ])("adds no search rule for a %s search", (_label, globalSearch) => {
    const { where, params } = model.buildBillingWhere({ ...noFilters, globalSearch });

    expect(where).not.toContain("search_vector");
    expect(params).toEqual([]);
  });

  it("searches whole words with plainto_tsquery, and dates as a phrase", () => {
    const { where, params } = model.buildBillingWhere({ ...noFilters, globalSearch: "ñandú" });

    expect(squash(where)).toBe(`WHERE ${SEARCH_RULE}`);
    expect(params).toEqual(["ñandú"]);
  });

  it.each(["FAC-000001", "2026-11-10", "a"])(
    "binds the search text %s as a param instead of inlining it",
    (globalSearch) => {
      const { where, params } = model.buildBillingWhere({ ...noFilters, globalSearch });

      expect(squash(where)).toContain(SEARCH_RULE);
      expect(where).not.toContain(globalSearch === "a" ? "'a'" : globalSearch);
      expect(params).toEqual([globalSearch]);
    },
  );

  it("uses a date pattern that matches only date or year-month text", () => {
    // The same regex the SQL CASE uses to choose phraseto_tsquery.
    const dateSearch = /^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$/;

    expect(
      ["2026-11-10", "2026/11", "2026.11.10", "2026 1 5"].every((s) => dateSearch.test(s)),
    ).toBe(true);
    expect(["2026", "FAC-2026-11", "2026-11-10x", "26-11-10"].some((s) => dateSearch.test(s))).toBe(
      false,
    );
  });
});

describe("getBillingListModel", () => {
  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "25" }])
        : queryResult([{ id: "F1", ticketNumber: "FAC-1" }]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("returns the page of rows and the total as a number", async () => {
    await expect(model.getBillingListModel(noFilters, [], 1, 10)).resolves.toEqual({
      rows: [{ id: "F1", ticketNumber: "FAC-1" }],
      total: 25,
    });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("selects every landing column from the GOST_SCHEMA table", async () => {
    await model.getBillingListModel(noFilters, [], 1, 10);

    const sql = squash(rowsCall()[0]);
    expect(sql).toContain("FROM gost.tbl_gost_stl_facturacion");
    expect(sql).not.toContain("WHERE");
    for (const fragment of [
      'col_id AS "id"',
      'col_name AS "ticketNumber"',
      'col_stl_farmer_name__c AS "customer"',
      'col_stl_acopio__c AS "stockpiling"',
      'col_stl_accion_de_facturacion__c AS "billingAction"',
      'col_ownerid AS "team"',
      'col_stl_assigned_user__c AS "assignedUser"',
      'col_stl_estado__c AS "status"',
      'col_createddate AS "createdDate"',
    ]) {
      expect(sql).toContain(fragment);
    }
    expect(squash(countCall()[0])).toBe(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_facturacion",
    );
  });

  it("uses $1/$2 for LIMIT/OFFSET when there are no filters", async () => {
    await model.getBillingListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain("LIMIT $1 OFFSET $2");
    expect(rowsCall()[1]).toEqual([10, 0]);
    expect(countCall()[1]).toEqual([]);
  });

  it("puts LIMIT/OFFSET after the filter params and computes the offset", async () => {
    await model.getBillingListModel(
      { ...noFilters, team: ["A"], createdDateTo: "2026-01-31", globalSearch: "x" },
      [],
      3,
      20,
    );

    expect(squash(rowsCall()[0])).toContain("LIMIT $4 OFFSET $5");
    expect(rowsCall()[1]).toEqual([["A"], "2026-01-31", "x", 20, 40]);
    // The count uses the same filter, without paging.
    expect(countCall()[1]).toEqual([["A"], "2026-01-31", "x"]);
    expect(squash(countCall()[0])).toContain("WHERE col_ownerid");
    expect(squash(countCall()[0])).not.toContain("LIMIT");
  });

  it.each([
    [1, 100, 0],
    [2, 10, 10],
    [5, 7, 28],
  ])("page %i with pageSize %i skips %i rows", async (page, pageSize, offset) => {
    await model.getBillingListModel(noFilters, [], page, pageSize);

    expect(rowsCall()[1]).toEqual([pageSize, offset]);
  });

  it("sorts newest first by default, with col_id as a tiebreaker", async () => {
    await model.getBillingListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_createddate DESC NULLS LAST, col_id ASC LIMIT",
    );
  });

  it("maps sort columns to their DB columns in the given order", async () => {
    await model.getBillingListModel(
      noFilters,
      [
        { col: "customer", dir: "asc" },
        { col: "ticketNumber", dir: "desc" },
      ],
      1,
      10,
    );

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_stl_farmer_name__c ASC NULLS LAST, col_name DESC NULLS LAST, col_id ASC",
    );
  });

  it.each([
    ["ticketNumber", "col_name"],
    ["customer", "col_stl_farmer_name__c"],
    ["stockpiling", "col_stl_acopio__c"],
    ["billingAction", "col_stl_accion_de_facturacion__c"],
    ["team", "col_ownerid"],
    ["assignedUser", "col_stl_assigned_user__c"],
    ["status", "col_stl_estado__c"],
    ["createdDate", "col_createddate"],
  ] as [BillingSortCol, string][])("sorts by %s using %s", async (col, column) => {
    await model.getBillingListModel(noFilters, [{ col, dir: "asc" }], 1, 10);

    expect(squash(rowsCall()[0])).toContain(`ORDER BY ${column} ASC NULLS LAST, col_id ASC`);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getBillingListModel(noFilters, [], 1, 10)).rejects.toThrow("db down");
  });

  it("propagates a count failure even when the rows query succeeds", async () => {
    query.mockImplementation(async (sql: string) => {
      if (sql.includes("COUNT(*)")) throw new Error("count failed");
      return queryResult([]);
    });

    await expect(model.getBillingListModel(noFilters, [], 1, 10)).rejects.toThrow("count failed");
  });
});

describe("getBillingDistinctModel", () => {
  it.each([
    ["team", "col_ownerid"],
    ["status", "col_stl_estado__c"],
    ["client", "col_stl_farmer_name__c"],
  ] as const)("lists distinct non-empty %s values A–Z", async (dropdown, column) => {
    query.mockResolvedValue(queryResult([{ value: "A" }, { value: "B" }]));

    await expect(model.getBillingDistinctModel(dropdown, noFilters)).resolves.toEqual(["A", "B"]);

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toBe(
      `SELECT DISTINCT ${column} AS value FROM gost.tbl_gost_stl_facturacion WHERE NULLIF(TRIM(${column}), '') IS NOT NULL ORDER BY value`,
    );
    expect(query.mock.calls[0]![1]).toEqual([]);
  });

  it("is narrowed by the other filters but not by its own", async () => {
    query.mockResolvedValue(queryResult([]));

    await model.getBillingDistinctModel("status", {
      team: ["T"],
      status: ["S"],
      client: ["C"],
      globalSearch: "zebra42",
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(params).toEqual([["T"], ["C"], "zebra42"]);
    expect(squash(sql)).toContain("col_ownerid = ANY($1::text[])");
    expect(squash(sql)).toContain("col_stl_farmer_name__c = ANY($2::text[])");
    expect(squash(sql)).not.toContain("col_stl_estado__c = ANY");
    expect(sql).not.toContain("zebra42");
  });

  it("returns an empty list when nothing matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getBillingDistinctModel("team", noFilters)).resolves.toEqual([]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getBillingDistinctModel("client", noFilters)).rejects.toThrow("db down");
  });
});

describe("detail queries", () => {
  beforeEach(() => {
    query.mockResolvedValue(queryResult([]));
  });

  it("queryTicketBillingDetails matches col_id exactly with a bound param", async () => {
    const result = queryResult([{ Id: "F1" }]);
    query.mockResolvedValue(result);

    await expect(model.queryTicketBillingDetails("zebra42'; --")).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_facturacion b WHERE b.col_id = $1");
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42'; --"]);
  });

  it("queryTicketBillingDetails selects every mapped detail field", async () => {
    await model.queryTicketBillingDetails("F1");

    const sql = squash(query.mock.calls[0]![0]);
    for (const fragment of [
      'b.col_id AS "Id"',
      'b.col_name AS "Ticket Number"',
      'b.col_stl_farmer_name__c AS "Client"',
      'b.col_createddate AS "Creation Date"',
      'b.col_stl_acopio__c AS "Collection"',
      'b.col_stl_cosecha__c AS "Harvest"',
      'b.col_stl_assigned_user__c AS "Assigned User"',
      'b.col_stl_certification_observation__c AS "Certification Observation"',
      'b.col_ownerid AS "Assigned Equipment"',
      'b.col_stl_bu_name__c AS "BU Name"',
      'b.col_stl_accion_de_facturacion__c AS "Billing Action"',
      'b.col_stl_contrato_de_servicio__c AS "Service Contract"',
      'b.col_stl_producto__c AS "Product"',
      'b.col_stl_estado__c AS "Status"',
    ]) {
      expect(sql).toContain(fragment);
    }
  });

  it("queryBillingHistory reads the history table newest first", async () => {
    await model.queryBillingHistory("zebra42");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_bmcrf_stl_facturacion__history h WHERE h.col_parentid = $1 ORDER BY h.col_createddate DESC",
    );
    expect(squash(sql)).toContain('h.col_createddate AS "Creation Date"');
    expect(squash(sql)).toContain('h.col_createdbyname AS "Created By"');
    expect(squash(sql)).toContain('h.col_action AS "Action"');
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("propagates a DB error from the detail queries", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.queryTicketBillingDetails("F1")).rejects.toThrow("db down");
    await expect(model.queryBillingHistory("F1")).rejects.toThrow("db down");
  });
});
