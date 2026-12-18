import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type { AfPaymentFilters, AfPaymentSortCol } from "./af-payment.types.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./af-payment.model.js");

const noFilters: AfPaymentFilters = { team: [], status: [], client: [] };
const TICKET = "zebra42ticket00";

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

const SEARCH_RULE =
  "col_pago_af_search_vector @@ (CASE WHEN $1 ~ '^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$' THEN phraseto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) ELSE plainto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) END)";

describe("buildAfPaymentWhere", () => {
  it("returns no WHERE clause and no params when there are no filters", () => {
    expect(model.buildAfPaymentWhere(noFilters)).toEqual({
      where: "",
      params: [],
    });
  });

  it("numbers placeholders in order and never puts values in the SQL text", () => {
    const { where, params } = model.buildAfPaymentWhere({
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
    expect(where).toContain("col_pago_af_search_vector @@");
    expect(where).toContain("regexp_replace($6,");
    expect(where).not.toContain("O'Brien");
    expect(where).not.toContain("zebra42");
    expect(where).not.toContain("Team A");
    expect(where).not.toContain("2026-01-01");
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
    const { where } = model.buildAfPaymentWhere({ ...noFilters, team: ["A"], status: ["B"] });

    expect(where).toBe(
      "WHERE col_ownerid = ANY($1::text[]) AND col_bmcrf_estado__c = ANY($2::text[])",
    );
  });

  it("filters the client dropdown on the customer column", () => {
    expect(model.buildAfPaymentWhere({ ...noFilters, client: ["C"] })).toEqual({
      where: "WHERE col_bmcrf_farmer_name__c = ANY($1::text[])",
      params: [["C"]],
    });
  });

  it("supports a one-sided date range (to only)", () => {
    const { where, params } = model.buildAfPaymentWhere({
      ...noFilters,
      createdDateTo: "2026-06-30",
    });

    expect(where).toContain("col_bmcrf_createddate_clone__c <= $1::date");
    expect(where).not.toContain(">=");
    expect(params).toEqual(["2026-06-30"]);
  });

  it("supports a one-sided date range (from only)", () => {
    const { where, params } = model.buildAfPaymentWhere({
      ...noFilters,
      createdDateFrom: "2026-06-01",
    });

    expect(where).toContain("col_bmcrf_createddate_clone__c >= $1::date");
    expect(where).not.toContain("<=");
    expect(params).toEqual(["2026-06-01"]);
  });

  it.each(["team", "status", "client"] as const)(
    "leaves out the %s selection when building that dropdown's own options",
    (dropdown) => {
      const filters = { team: ["T"], status: ["S"], client: ["C"] };
      const { where, params } = model.buildAfPaymentWhere(filters, dropdown);

      expect(params).toHaveLength(2);
      expect(params).not.toContainEqual(filters[dropdown]);
      expect(where).toContain("$2");
      expect(where).not.toContain("$3");
    },
  );

  it("still applies dates and search when a dropdown is ignored", () => {
    const { params } = model.buildAfPaymentWhere(
      { team: ["T"], status: [], client: [], createdDateFrom: "2026-01-01", globalSearch: "q" },
      "team",
    );

    expect(params).toEqual(["2026-01-01", "q"]);
  });

  it.each([
    ["undefined", undefined],
    ["empty", ""],
    ["punctuation only", " --- !!! "],
  ])("adds no search rule for a %s search", (_label, globalSearch) => {
    const { where, params } = model.buildAfPaymentWhere({ ...noFilters, globalSearch });

    expect(where).not.toContain("search_vector");
    expect(params).toEqual([]);
  });

  it.each([
    ["a non-latin word", "ñandú"],
    ["a single digit", "7"],
    ["a date", "2026-11-10"],
    ["text with tsquery operators", "a & !b | c:*"],
  ])("searches whole words for %s (plainto_tsquery, dates as a phrase)", (_label, text) => {
    const { where, params } = model.buildAfPaymentWhere({ ...noFilters, globalSearch: text });

    expect(squash(where)).toBe(`WHERE ${SEARCH_RULE}`);
    expect(params).toEqual([text]);
  });
});

describe("getAfPaymentListModel", () => {
  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "25" }])
        : queryResult([{ id: "P1", ticketNumber: "PAF-1" }]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("runs rows and count together and returns the total as a number", async () => {
    await expect(model.getAfPaymentListModel(noFilters, [], 1, 10)).resolves.toEqual({
      rows: [{ id: "P1", ticketNumber: "PAF-1" }],
      total: 25,
    });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("selects the landing columns from the GOST_SCHEMA table, dates as text", async () => {
    await model.getAfPaymentListModel(noFilters, [], 1, 10);

    const sql = squash(rowsCall()[0]);
    expect(sql).toContain('col_id AS "id"');
    expect(sql).toContain('col_name AS "ticketNumber"');
    expect(sql).toContain('col_bmcrf_farmer_name__c AS "customer"');
    expect(sql).toContain('col_ownerid AS "team"');
    expect(sql).toContain('col_bmcrf_assigned_user__c AS "assignedUser"');
    expect(sql).toContain('col_bmcrf_estado__c AS "status"');
    expect(sql).toContain('col_bmcrf_createddate_clone__c::text AS "createdDate"');
    expect(sql).toContain("FROM gost.tbl_gost_stl_pago_af");
    expect(squash(countCall()[0])).toBe(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_pago_af",
    );
  });

  it("uses LIMIT $1 OFFSET $2 with no filters", async () => {
    await model.getAfPaymentListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain("LIMIT $1 OFFSET $2");
    expect(rowsCall()[1]).toEqual([10, 0]);
    expect(countCall()[1]).toEqual([]);
  });

  it("puts LIMIT/OFFSET after the filter params and computes the offset", async () => {
    await model.getAfPaymentListModel({ ...noFilters, team: ["A"], globalSearch: "x" }, [], 3, 20);

    expect(squash(rowsCall()[0])).toContain("LIMIT $3 OFFSET $4");
    expect(rowsCall()[1]).toEqual([["A"], "x", 20, 40]);
    // The count uses the same filter, without paging.
    expect(countCall()[1]).toEqual([["A"], "x"]);
    expect(squash(countCall()[0])).toContain("WHERE col_ownerid");
    expect(squash(countCall()[0])).not.toContain("LIMIT");
  });

  it("sorts newest first by default, with col_id as a tiebreaker", async () => {
    await model.getAfPaymentListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_bmcrf_createddate_clone__c DESC NULLS LAST, col_id ASC",
    );
  });

  it("maps sort columns to their DB columns in the given order", async () => {
    await model.getAfPaymentListModel(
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

  it.each([
    ["ticketNumber", "col_name"],
    ["customer", "col_bmcrf_farmer_name__c"],
    ["team", "col_ownerid"],
    ["assignedUser", "col_bmcrf_assigned_user__c"],
    ["status", "col_bmcrf_estado__c"],
    ["createdDate", "col_bmcrf_createddate_clone__c"],
  ] as [AfPaymentSortCol, string][])("sorts %s by %s", async (col, column) => {
    await model.getAfPaymentListModel(noFilters, [{ col, dir: "asc" }], 1, 10);

    expect(squash(rowsCall()[0])).toContain(`ORDER BY ${column} ASC NULLS LAST, col_id ASC`);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getAfPaymentListModel(noFilters, [], 1, 10)).rejects.toThrow("db down");
  });
});

describe("getAfPaymentDistinctModel", () => {
  it.each([
    ["team", "col_ownerid"],
    ["status", "col_bmcrf_estado__c"],
    ["client", "col_bmcrf_farmer_name__c"],
  ] as const)("lists distinct non-empty %s values A–Z", async (dropdown, column) => {
    query.mockResolvedValue(queryResult([{ value: "A" }, { value: "B" }]));

    await expect(model.getAfPaymentDistinctModel(dropdown, noFilters)).resolves.toEqual(["A", "B"]);

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toContain(`SELECT DISTINCT ${column} AS value`);
    expect(sql).toContain("FROM gost.tbl_gost_stl_pago_af");
    expect(sql).toContain(
      `WHERE NULLIF(TRIM(${column}), '') IS NOT NULL`,
    );
    expect(sql).toContain("ORDER BY value");
    expect(query.mock.calls[0]![1]).toEqual([]);
  });

  it("is narrowed by the other filters but not by its own", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(
      model.getAfPaymentDistinctModel("status", {
        team: ["T"],
        status: ["S"],
        client: [],
        globalSearch: "zebra42",
      }),
    ).resolves.toEqual([]);

    const [sql, params] = query.mock.calls[0]!;
    expect(params).toEqual([["T"], "zebra42"]);
    expect(String(sql)).not.toContain("zebra42");
    expect(String(sql)).not.toContain("col_bmcrf_estado__c = ANY");
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getAfPaymentDistinctModel("team", noFilters)).rejects.toThrow("db down");
  });
});

describe("getAfPaymentTicketDetailsModel", () => {
  it("returns the ticket row, matching col_id with a bound param", async () => {
    const row = { ticketId: TICKET, ticketNumber: "PAF-1" };
    query.mockResolvedValue(queryResult([row]));

    await expect(model.getAfPaymentTicketDetailsModel(TICKET)).resolves.toEqual(row);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_pago_af WHERE col_id = $1");
    expect(String(sql)).not.toContain(TICKET);
    expect(params).toEqual([TICKET]);
  });

  it("maps the card fields, the date as text and unmapped bank accounts as NULL", async () => {
    query.mockResolvedValue(queryResult([]));

    await model.getAfPaymentTicketDetailsModel(TICKET);

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toContain('col_id AS "ticketId"');
    expect(sql).toContain('col_name AS "ticketNumber"');
    expect(sql).toContain('col_ownerid AS "assignedEquipment"');
    expect(sql).toContain('col_bmcrf_bu_name__c AS "buName"');
    expect(sql).toContain('col_bmcrf_createddate_clone__c::text AS "creationDate"');
    expect(sql).toContain('col_bmcrf_bu_country_station__c AS "countryStation"');
    expect(sql).toContain('NULL::text AS "customerBankAccounts"');
    expect(sql).toContain('col_bmcrf_assigned_user__c AS "assignedUser"');
    expect(sql).toContain('col_bmcrf_estado__c AS "status"');
    expect(sql).toContain('col_bmcrf_bu_observation__c AS "buObservation"');
    expect(sql).toContain('col_bmcrf_payment_observation__c AS "paymentObservation"');
    expect(sql).toContain('col_bmcrf_control_observation__c AS "paymentControlObservation"');
    expect(sql).toMatch(/AS "client"/);
    expect(sql).toMatch(/AS "abNumber"/);
  });

  it("returns NOT_FOUND when no ticket matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAfPaymentTicketDetailsModel("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getAfPaymentTicketDetailsModel(TICKET)).rejects.toThrow("db down");
  });
});

describe("getAfPaymentAttachmentsModel", () => {
  it("returns the attachments of the ticket, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "A1" }]));

    await expect(model.getAfPaymentAttachmentsModel(TICKET)).resolves.toEqual([
      { attachmentId: "A1" },
    ]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_attachment WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(squash(sql)).toContain('col_bodylength::double precision AS "size"');
    expect(String(sql)).not.toContain(TICKET);
    expect(params).toEqual([TICKET]);
  });

  it("returns an empty list when the ticket has no attachments", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAfPaymentAttachmentsModel(TICKET)).resolves.toEqual([]);
  });
});

describe("getAfPaymentStockpilingDetailsModel", () => {
  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "21" }])
        : queryResult([{ lineId: "L1", stockpiling: "S1" }]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("returns the rows and the count as a number", async () => {
    await expect(
      model.getAfPaymentStockpilingDetailsModel({ ticketId: TICKET, page: 1, pageSize: 10 }),
    ).resolves.toEqual({ rows: [{ lineId: "L1", stockpiling: "S1" }], totalItems: 21 });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("pages with bound LIMIT/OFFSET, oldest first with a stable tiebreaker", async () => {
    await model.getAfPaymentStockpilingDetailsModel({ ticketId: TICKET, page: 3, pageSize: 10 });

    const [sql, params] = rowsCall();
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_pago_af_line WHERE col_bmcrf_stl_pago_af__c = $1",
    );
    expect(squash(sql)).toContain(
      "ORDER BY col_createddate ASC NULLS LAST, col_id ASC LIMIT $2 OFFSET $3",
    );
    expect(squash(sql)).toContain('col_bmcrf_acopio__c AS "stockpiling"');
    expect(squash(sql)).toContain('col_bmcrf_prioridad_de_pago__c AS "paymentPriority"');
    expect(String(sql)).not.toContain(TICKET);
    expect(params).toEqual([TICKET, 10, 20]);
  });

  it("uses offset 0 for the first page", async () => {
    await model.getAfPaymentStockpilingDetailsModel({ ticketId: TICKET, page: 1, pageSize: 25 });

    expect(rowsCall()[1]).toEqual([TICKET, 25, 0]);
  });

  it("counts the lines of the same ticket without paging", async () => {
    await model.getAfPaymentStockpilingDetailsModel({ ticketId: TICKET, page: 2, pageSize: 5 });

    expect(squash(countCall()[0])).toBe(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_pago_af_line WHERE col_bmcrf_stl_pago_af__c = $1",
    );
    expect(countCall()[1]).toEqual([TICKET]);
  });

  it("returns no rows and 0 for an unknown ticket", async () => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)") ? queryResult([{ total: "0" }]) : queryResult([]),
    );

    await expect(
      model.getAfPaymentStockpilingDetailsModel({ ticketId: "missing", page: 1, pageSize: 10 }),
    ).resolves.toEqual({ rows: [], totalItems: 0 });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(
      model.getAfPaymentStockpilingDetailsModel({ ticketId: TICKET, page: 1, pageSize: 10 }),
    ).rejects.toThrow("db down");
  });
});

describe("getAfPaymentBankAccountDetailsModel", () => {
  it("returns the 15 bank accounts of the ticket", async () => {
    const row = { "Bank Account 1": "123", "Amount 1": "10.50", "Payment Detail 1": "x" };
    query.mockResolvedValue(queryResult([row]));

    await expect(model.getAfPaymentBankAccountDetailsModel(TICKET)).resolves.toEqual({
      bankAccountDetails: row,
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_pago_af WHERE col_id = $1");
    expect(String(sql).match(/AS "Bank Account \d+"/g)).toHaveLength(15);
    expect(String(sql).match(/AS "Amount \d+"/g)).toHaveLength(15);
    expect(String(sql).match(/AS "Payment Detail \d+"/g)).toHaveLength(15);
    expect(squash(sql)).toContain('col_bmcrf_bank_account_15__c AS "Bank Account 15"');
    expect(squash(sql)).toContain('col_bmcrf_cantidad_15__c AS "Amount 15"');
    expect(squash(sql)).toContain('col_bmcrf_payment_detail_15__c AS "Payment Detail 15"');
    expect(String(sql)).not.toContain(TICKET);
    expect(params).toEqual([TICKET]);
  });

  it("returns NOT_FOUND when no ticket matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAfPaymentBankAccountDetailsModel("missing")).resolves.toEqual({
      error: "NOT_FOUND",
    });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getAfPaymentBankAccountDetailsModel(TICKET)).rejects.toThrow("db down");
  });
});

describe("getAfPaymentHistoryModel", () => {
  it("reads the history table newest first, col_seq breaking ties", async () => {
    const rows = [{ createdDate: null, createdByName: "A", action: "Created." }];
    query.mockResolvedValue(queryResult(rows));

    await expect(model.getAfPaymentHistoryModel(TICKET)).resolves.toEqual(rows);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_bmcrf_stl_pago_af__history WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_seq DESC");
    expect(String(sql)).not.toContain(TICKET);
    expect(params).toEqual([TICKET]);
  });

  it("returns an empty list for an unknown ticket", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getAfPaymentHistoryModel("missing")).resolves.toEqual([]);
  });
});
