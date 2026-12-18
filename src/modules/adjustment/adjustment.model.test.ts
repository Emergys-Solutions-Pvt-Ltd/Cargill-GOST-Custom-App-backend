import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type { AdjustmentFilters, AdjustmentOptionFilter } from "./adjustment.types.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./adjustment.model.js");

const noFilters: AdjustmentFilters = { team: [], status: [], client: [], adjustmentConcept: [] };

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

const SEARCH_RULE =
  "col_request_adjustment_load_search_vector @@ (CASE WHEN $1 ~ '^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$' THEN phraseto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) ELSE plainto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) END)";

describe("buildAdjustmentWhere", () => {
  it("returns no WHERE clause and no params when there are no filters", () => {
    expect(model.buildAdjustmentWhere(noFilters)).toEqual({
      where: "",
      params: [],
    });
  });

  it("numbers placeholders in order and never puts values in the SQL text", () => {
    const { where, params } = model.buildAdjustmentWhere({
      team: ["zebra42team"],
      status: ["Open", "Closed"],
      client: ["O'Brien; DROP TABLE x"],
      adjustmentConcept: ["zebra42concept"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "zebra42",
    });

    expect(where).toContain("col_stl_team_field__c = ANY($1::text[])");
    expect(where).toContain("col_stl_status__c = ANY($2::text[])");
    expect(where).toContain("col_stl_cliente__c = ANY($3::text[])");
    expect(where).toContain("col_stl_instrumento_de_ajuste__c = ANY($4::text[])");
    expect(where).toContain("col_createddate >= $5::date");
    expect(where).toContain("col_createddate < $6::date + 1");
    expect(squash(where)).toContain("col_request_adjustment_load_search_vector @@ (CASE WHEN $7");
    for (const value of ["zebra42", "O'Brien", "Open", "2026-01-01", "2026-12-31"]) {
      expect(where).not.toContain(value);
    }
    expect(params).toEqual([
      ["zebra42team"],
      ["Open", "Closed"],
      ["O'Brien; DROP TABLE x"],
      ["zebra42concept"],
      "2026-01-01",
      "2026-12-31",
      "zebra42",
    ]);
  });

  it("filters client and adjustmentConcept by their filter columns, not the table columns", () => {
    const { where } = model.buildAdjustmentWhere({
      ...noFilters,
      client: ["C"],
      adjustmentConcept: ["A"],
    });

    expect(where).not.toContain("col_stl_cliente_name__c");
    expect(where).not.toContain("col_stl_concepto_de_ajuste__c");
    expect(where).toBe(
      "WHERE col_stl_cliente__c = ANY($1::text[]) AND col_stl_instrumento_de_ajuste__c = ANY($2::text[])",
    );
  });

  it("joins every rule with AND", () => {
    const { where } = model.buildAdjustmentWhere({ ...noFilters, team: ["A"], status: ["B"] });

    expect(where).toBe(
      "WHERE col_stl_team_field__c = ANY($1::text[]) AND col_stl_status__c = ANY($2::text[])",
    );
  });

  it("supports a from-only date range", () => {
    const { where, params } = model.buildAdjustmentWhere({
      ...noFilters,
      createdDateFrom: "2026-06-01",
    });

    expect(where).toBe("WHERE col_createddate >= $1::date");
    expect(params).toEqual(["2026-06-01"]);
  });

  it("supports a to-only date range that includes the whole last day", () => {
    const { where, params } = model.buildAdjustmentWhere({
      ...noFilters,
      createdDateTo: "2026-06-30",
    });

    expect(where).toBe("WHERE col_createddate < $1::date + 1");
    expect(where).not.toContain(">=");
    expect(params).toEqual(["2026-06-30"]);
  });

  it.each(["team", "status", "client", "adjustmentConcept"] as const)(
    "leaves out the %s selection when building that dropdown's own options",
    (dropdown: AdjustmentOptionFilter) => {
      const filters: AdjustmentFilters = {
        team: ["T"],
        status: ["S"],
        client: ["C"],
        adjustmentConcept: ["A"],
      };
      const { where, params } = model.buildAdjustmentWhere(filters, dropdown);

      expect(params).toHaveLength(3);
      expect(params).not.toContainEqual(filters[dropdown]);
      expect(where).toContain("$3");
      expect(where).not.toContain("$4");
    },
  );

  it("keeps the date range and search when a dropdown is ignored", () => {
    const { params } = model.buildAdjustmentWhere(
      { ...noFilters, status: ["S"], createdDateFrom: "2026-01-01", globalSearch: "x" },
      "status",
    );

    expect(params).toEqual(["2026-01-01", "x"]);
  });

  it.each([
    ["undefined", undefined],
    ["empty", ""],
    ["whitespace only", "   "],
    ["punctuation only", " --- !!! "],
  ])("adds no search rule for a %s search", (_label, globalSearch) => {
    const { where, params } = model.buildAdjustmentWhere({ ...noFilters, globalSearch });

    expect(where).not.toContain("search_vector");
    expect(params).toEqual([]);
  });

  it.each([
    ["letters with accents", "ñandú"],
    ["a single digit", "7"],
    ["a ticket number", "RAL-000001"],
    ["a date", "2026-11-10"],
  ])("searches %s with the plainto/phraseto rule", (_label, globalSearch) => {
    const { where, params } = model.buildAdjustmentWhere({ ...noFilters, globalSearch });

    expect(squash(where)).toBe(`WHERE ${SEARCH_RULE}`);
    expect(params).toEqual([globalSearch]);
  });
});

describe("getAdjustmentListModel", () => {
  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "25" }])
        : queryResult([{ id: "A1", ticketNumber: "RAL-1" }]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("runs the rows and count queries and returns the total as a number", async () => {
    await expect(model.getAdjustmentListModel(noFilters, [], 1, 10)).resolves.toEqual({
      rows: [{ id: "A1", ticketNumber: "RAL-1" }],
      total: 25,
    });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("selects the landing columns from the GOST_SCHEMA table", async () => {
    await model.getAdjustmentListModel(noFilters, [], 1, 10);

    const sql = squash(rowsCall()[0]);
    expect(sql).toContain("FROM gost.tbl_gost_stl_request_adjustment_load");
    expect(sql).toContain('col_id AS "id"');
    expect(sql).toContain('col_name AS "ticketNumber"');
    expect(sql).toContain('col_stl_cliente_name__c AS "customer"');
    expect(sql).toContain('col_stl_acopio__c AS "stockpiling"');
    expect(sql).toContain('col_stl_accion_de_liquidacion_pago__c AS "action"');
    expect(sql).toContain('col_stl_concepto_de_ajuste__c AS "adjustmentConcept"');
    expect(sql).toContain('col_stl_team_field__c AS "team"');
    expect(sql).toContain('col_stl_usuarion_asignado__c AS "assignedUser"');
    expect(sql).toContain('col_stl_status__c AS "status"');
    expect(sql).toContain('col_createddate AS "createdDate"');
    expect(sql).not.toContain("WHERE");
    expect(squash(countCall()[0])).toBe(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_request_adjustment_load",
    );
  });

  it("uses LIMIT $1 OFFSET $2 when there are no filters", async () => {
    await model.getAdjustmentListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain("LIMIT $1 OFFSET $2");
    expect(rowsCall()[1]).toEqual([10, 0]);
    expect(countCall()[1]).toEqual([]);
  });

  it("puts LIMIT/OFFSET after the filter params and computes the offset", async () => {
    await model.getAdjustmentListModel(
      { ...noFilters, team: ["A"], createdDateTo: "2026-02-28", globalSearch: "zebra42" },
      [],
      3,
      20,
    );

    expect(squash(rowsCall()[0])).toContain("LIMIT $4 OFFSET $5");
    expect(rowsCall()[1]).toEqual([["A"], "2026-02-28", "zebra42", 20, 40]);
    expect(String(rowsCall()[0])).not.toContain("zebra42");
    // The count uses the same filter, without paging.
    expect(countCall()[1]).toEqual([["A"], "2026-02-28", "zebra42"]);
    expect(squash(countCall()[0])).toContain(
      "WHERE col_stl_team_field__c",
    );
    expect(squash(countCall()[0])).not.toContain("LIMIT");
  });

  it("sorts newest first by default, with col_id as a tiebreaker", async () => {
    await model.getAdjustmentListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id ASC");
  });

  it("maps every sort column to its DB column in the given order", async () => {
    await model.getAdjustmentListModel(
      noFilters,
      [
        { col: "customer", dir: "asc" },
        { col: "ticketNumber", dir: "desc" },
        { col: "stockpiling", dir: "asc" },
        { col: "action", dir: "desc" },
        { col: "adjustmentConcept", dir: "asc" },
      ],
      1,
      10,
    );

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_stl_cliente_name__c ASC NULLS LAST, col_name DESC NULLS LAST, col_stl_acopio__c ASC NULLS LAST, col_stl_accion_de_liquidacion_pago__c DESC NULLS LAST, col_stl_concepto_de_ajuste__c ASC NULLS LAST, col_id ASC",
    );
  });

  it("maps the remaining sort columns", async () => {
    await model.getAdjustmentListModel(
      noFilters,
      [
        { col: "team", dir: "asc" },
        { col: "assignedUser", dir: "asc" },
        { col: "status", dir: "desc" },
        { col: "createdDate", dir: "asc" },
      ],
      1,
      10,
    );

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_stl_team_field__c ASC NULLS LAST, col_stl_usuarion_asignado__c ASC NULLS LAST, col_stl_status__c DESC NULLS LAST, col_createddate ASC NULLS LAST, col_id ASC",
    );
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getAdjustmentListModel(noFilters, [], 1, 10)).rejects.toThrow("db down");
  });
});

describe("getAdjustmentDistinctModel", () => {
  it.each([
    ["team", "col_stl_team_field__c"],
    ["status", "col_stl_status__c"],
    ["client", "col_stl_cliente__c"],
    ["adjustmentConcept", "col_stl_instrumento_de_ajuste__c"],
  ] as const)("lists distinct non-empty %s values A–Z", async (dropdown, column) => {
    query.mockResolvedValue(queryResult([{ value: "A" }, { value: "B" }]));

    await expect(model.getAdjustmentDistinctModel(dropdown, noFilters)).resolves.toEqual([
      "A",
      "B",
    ]);

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toBe(
      `SELECT DISTINCT ${column} AS value FROM gost.tbl_gost_stl_request_adjustment_load WHERE NULLIF(TRIM(${column}), '') IS NOT NULL ORDER BY value`,
    );
    expect(query.mock.calls[0]![1]).toEqual([]);
  });

  it("returns an empty list when there are no values", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAdjustmentDistinctModel("team", noFilters)).resolves.toEqual([]);
  });

  it("is narrowed by the other filters but not by its own", async () => {
    query.mockResolvedValue(queryResult([]));

    await model.getAdjustmentDistinctModel("status", {
      ...noFilters,
      team: ["T"],
      status: ["S"],
      globalSearch: "zebra42",
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(params).toEqual([["T"], "zebra42"]);
    expect(sql).not.toContain("col_stl_status__c = ANY");
    expect(sql).not.toContain("zebra42");
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getAdjustmentDistinctModel("team", noFilters)).rejects.toThrow("db down");
  });
});

describe("getTicketDetailsModel", () => {
  it("returns the ticket row, matched on col_id with a bound param", async () => {
    query.mockResolvedValue(queryResult([{ ticketId: "zebra42", ticketNumber: "RAL-1" }]));

    await expect(model.getTicketDetailsModel("zebra42")).resolves.toEqual({
      ticketId: "zebra42",
      ticketNumber: "RAL-1",
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_request_adjustment_load WHERE col_id = $1",
    );
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("selects the mapped columns, total as text", async () => {
    query.mockResolvedValue(queryResult([{ ticketId: "X" }]));

    await model.getTicketDetailsModel("X");

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toContain('SELECT col_id AS "ticketId"');
    expect(sql).toContain('col_stl_cliente_name__c AS "client"');
    expect(sql).toContain('col_stl_cliente__c AS "abNumber"');
    expect(sql).toContain('col_stl_total__c::text AS "total"');
    expect(sql).toContain('col_createddate AS "creationDate"');
    expect(sql).toContain('col_stl_status__c AS "status"');
    expect(sql).toContain('col_stl_control_de_pagos__c AS "lastPaymentControlUser"');
    expect(sql.match(/ AS "/g)).toHaveLength(33);
  });

  it("returns NOT_FOUND when no ticket matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getTicketDetailsModel("missing")).resolves.toEqual({ error: "NOT_FOUND" });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getTicketDetailsModel("X")).rejects.toThrow("db down");
  });
});

describe("getCountryDetailsModel", () => {
  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "21" }])
        : queryResult([{ countryStation: "Rosario" }]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("returns the page of rows and the total as a number", async () => {
    await expect(
      model.getCountryDetailsModel({ ticketId: "zebra42", page: 1, pageSize: 10 }),
    ).resolves.toEqual({ rows: [{ countryStation: "Rosario" }], totalItems: 21 });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("reads pending payments linked to the adjustment, paged and in a stable order", async () => {
    await model.getCountryDetailsModel({ ticketId: "zebra42", page: 3, pageSize: 10 });

    const sql = squash(rowsCall()[0]);
    expect(sql).toContain(
      "FROM gost.tbl_gost_stl_pending_payment WHERE col_stl_request_adjustment_load__c = $1",
    );
    expect(sql).toContain('col_bmcrf_elevador__c AS "countryStation"');
    expect(sql).toContain('col_bmcrf_days_delay__c AS "daysDelay"');
    expect(sql).toContain("ORDER BY col_createddate ASC NULLS LAST, col_id ASC LIMIT $2 OFFSET $3");
    expect(sql).not.toContain("zebra42");
    expect(rowsCall()[1]).toEqual(["zebra42", 10, 20]);
  });

  it("counts the same rows without paging", async () => {
    await model.getCountryDetailsModel({ ticketId: "zebra42", page: 2, pageSize: 5 });

    expect(squash(countCall()[0])).toBe(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_pending_payment WHERE col_stl_request_adjustment_load__c = $1",
    );
    expect(countCall()[1]).toEqual(["zebra42"]);
    expect(rowsCall()[1]).toEqual(["zebra42", 5, 5]);
  });

  it("returns no rows and 0 for an unknown ticket", async () => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)") ? queryResult([{ total: "0" }]) : queryResult([]),
    );

    await expect(
      model.getCountryDetailsModel({ ticketId: "missing", page: 1, pageSize: 10 }),
    ).resolves.toEqual({ rows: [], totalItems: 0 });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(
      model.getCountryDetailsModel({ ticketId: "X", page: 1, pageSize: 10 }),
    ).rejects.toThrow("db down");
  });
});

describe("getAttachmentsModel", () => {
  it("returns the attachments of the ticket, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "AT1" }]));

    await expect(model.getAttachmentsModel("zebra42")).resolves.toEqual([{ attachmentId: "AT1" }]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_attachment WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(squash(sql)).toContain('col_bodylength::double precision AS "size"');
    expect(squash(sql)).toContain('col_s3relativepath AS "relativePath"');
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("returns an empty list when there are none", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAttachmentsModel("X")).resolves.toEqual([]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getAttachmentsModel("X")).rejects.toThrow("db down");
  });
});

describe("getBankAccountDetailsModel", () => {
  it("returns the 15 bank account slots of the ticket", async () => {
    const row = { "Bank Account 1": "123", "Amount 1": "10", "Payment Detail 1": "Wire" };
    query.mockResolvedValue(queryResult([row]));

    await expect(model.getBankAccountDetailsModel("zebra42")).resolves.toEqual({
      bankAccountDetails: row,
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_request_adjustment_load WHERE col_id = $1",
    );
    expect(String(sql).match(/AS "Bank Account \d+"/g)).toHaveLength(15);
    expect(String(sql).match(/AS "Amount \d+"/g)).toHaveLength(15);
    expect(String(sql).match(/AS "Payment Detail \d+"/g)).toHaveLength(15);
    expect(squash(sql)).toContain('col_bmcrf_bank_account_15__c AS "Bank Account 15"');
    expect(squash(sql)).toContain('col_bmcrf_cantidad_7__c AS "Amount 7"');
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("returns NOT_FOUND when the ticket does not exist", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getBankAccountDetailsModel("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getBankAccountDetailsModel("X")).rejects.toThrow("db down");
  });
});

describe("getHistoryModel", () => {
  it("reads the history table newest first, with col_seq as tiebreaker", async () => {
    const rows = [{ createdDate: null, createdByName: "Ana", action: "Created." }];
    query.mockResolvedValue(queryResult(rows));

    await expect(model.getHistoryModel("zebra42")).resolves.toEqual(rows);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_bmcrf_stl_request_adjustment_load__history WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_seq DESC");
    expect(squash(sql)).toContain('col_createdbyname AS "createdByName"');
    expect(sql).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("returns an empty list for an unknown ticket", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getHistoryModel("missing")).resolves.toEqual([]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getHistoryModel("X")).rejects.toThrow("db down");
  });
});
