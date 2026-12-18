import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type {
  PaymentTicketFilters,
  PaymentTicketListRow,
  PaymentTicketSortCol,
} from "./payment-ticket.types.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./payment-ticket.model.js");

const noFilters: PaymentTicketFilters = { team: [], status: [], client: [] };

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

const SEARCH_RULE =
  "col_payment_ticket_search_vector @@ (CASE WHEN $1 ~ '^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$' THEN phraseto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) ELSE plainto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) END)";

describe("buildPaymentTicketWhere", () => {
  it("returns no WHERE clause and no params when there are no filters", () => {
    expect(model.buildPaymentTicketWhere(noFilters)).toEqual({
      where: "",
      params: [],
    });
  });

  it("numbers placeholders in order and never puts values in the SQL text", () => {
    const { where, params } = model.buildPaymentTicketWhere({
      team: ["Team zebra42"],
      status: ["Open", "Closed"],
      client: ["O'Brien; DROP TABLE x"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "quokka77",
    });

    expect(where).toContain("col_bmcrf_team__c = ANY($1::text[])");
    expect(where).toContain("col_bmcrf_status__c = ANY($2::text[])");
    expect(where).toContain("col_bmcrf_client_name__c = ANY($3::text[])");
    expect(where).toContain("col_bmcrf_createddateclone__c >= $4::date");
    expect(where).toContain("col_bmcrf_createddateclone__c <= $5::date");
    expect(where).toContain("col_payment_ticket_search_vector @@");
    expect(squash(where)).toContain("CASE WHEN $6 ~");
    for (const value of ["zebra42", "O'Brien", "DROP TABLE", "2026-01-01", "quokka77"]) {
      expect(where).not.toContain(value);
    }
    expect(params).toEqual([
      ["Team zebra42"],
      ["Open", "Closed"],
      ["O'Brien; DROP TABLE x"],
      "2026-01-01",
      "2026-12-31",
      "quokka77",
    ]);
  });

  it("joins every rule with AND", () => {
    const { where } = model.buildPaymentTicketWhere({
      ...noFilters,
      team: ["A"],
      client: ["C"],
    });

    expect(where).toBe(
      "WHERE col_bmcrf_team__c = ANY($1::text[]) AND col_bmcrf_client_name__c = ANY($2::text[])",
    );
  });

  it.each([
    ["from only", { createdDateFrom: "2026-06-01" }, ">= $1::date", "<="],
    ["to only", { createdDateTo: "2026-06-30" }, "<= $1::date", ">="],
  ])("supports a one-sided date range (%s)", (_label, dates, present, absent) => {
    const { where, params } = model.buildPaymentTicketWhere({ ...noFilters, ...dates });

    expect(where).toContain(`col_bmcrf_createddateclone__c ${present}`);
    expect(where).not.toContain(absent);
    expect(params).toEqual(Object.values(dates));
  });

  it.each(["team", "status", "client"] as const)(
    "leaves out the %s selection when building that dropdown's own options",
    (dropdown) => {
      const filters = { team: ["T"], status: ["S"], client: ["C"] };
      const { where, params } = model.buildPaymentTicketWhere(filters, dropdown);

      expect(params).toHaveLength(2);
      expect(params).not.toContainEqual(filters[dropdown]);
      expect(where).toContain("$2");
      expect(where).not.toContain("$3");
    },
  );

  it("still applies dates and search when a dropdown is ignored", () => {
    const { params } = model.buildPaymentTicketWhere(
      { ...noFilters, team: ["T"], createdDateFrom: "2026-01-01", globalSearch: "x" },
      "team",
    );

    expect(params).toEqual(["2026-01-01", "x"]);
  });

  it.each([
    ["undefined", undefined],
    ["empty", ""],
    ["punctuation only", " --- !!! "],
    ["symbols only", "%_*'\""],
  ])("adds no search rule for a %s search", (_label, globalSearch) => {
    const { where, params } = model.buildPaymentTicketWhere({ ...noFilters, globalSearch });

    expect(where).not.toContain("search_vector");
    expect(params).toEqual([]);
  });

  it.each([
    ["letters", "ñandú"],
    ["digits", "000001"],
    ["a ticket number with punctuation", "PTK-000001"],
    ["a date", "2026-11-10"],
  ])("searches whole words with plainto_tsquery, and dates as a phrase (%s)", (_l, text) => {
    const { where, params } = model.buildPaymentTicketWhere({ ...noFilters, globalSearch: text });

    expect(squash(where)).toBe(`WHERE ${SEARCH_RULE}`);
    expect(params).toEqual([text]);
  });
});

describe("getPaymentTicketsModel", () => {
  const row: PaymentTicketListRow = {
    id: "PT1",
    ticketNumber: "PTK-000001",
    client: "Client 1",
    countryStation: "AR",
    paymentPriority: "High",
    team: "Team A",
    assignedUser: "user1",
    status: "Open",
    createdDate: "2026-11-10",
  };

  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)") ? queryResult([{ total: "25" }]) : queryResult([row]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("returns the page of rows and the total as a number, running both queries", async () => {
    await expect(model.getPaymentTicketsModel(noFilters, [], 1, 10)).resolves.toEqual({
      rows: [row],
      total: 25,
    });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("selects the mapped columns from the GOST_SCHEMA table, dates as text", async () => {
    await model.getPaymentTicketsModel(noFilters, [], 1, 10);

    const sql = squash(rowsCall()[0]);
    expect(sql).toContain("FROM gost.tbl_gost_stl_payment_ticket");
    expect(sql).toContain('col_id AS "id"');
    expect(sql).toContain('col_bmcrf_ticket_number__c AS "ticketNumber"');
    expect(sql).toContain('col_bmcrf_client_name__c AS "client"');
    expect(sql).toContain('col_bmcrf_bu_country_station__c AS "countryStation"');
    expect(sql).toContain('col_bmcrf_payment_priority__c AS "paymentPriority"');
    expect(sql).toContain('col_bmcrf_team__c AS "team"');
    expect(sql).toContain('col_bmcrf_assigned_user__c AS "assignedUser"');
    expect(sql).toContain('col_bmcrf_status__c AS "status"');
    expect(sql).toContain('col_bmcrf_createddateclone__c::text AS "createdDate"');
    expect(sql).not.toContain("WHERE");
    expect(squash(countCall()[0])).toBe(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_payment_ticket",
    );
  });

  it("uses LIMIT $1 OFFSET $2 with no filters and offset 0 on page 1", async () => {
    await model.getPaymentTicketsModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain("LIMIT $1 OFFSET $2");
    expect(rowsCall()[1]).toEqual([10, 0]);
    expect(countCall()[1]).toEqual([]);
  });

  it("puts LIMIT/OFFSET after the filter params and computes the offset", async () => {
    await model.getPaymentTicketsModel(
      { ...noFilters, status: ["zebra42"], createdDateTo: "2026-02-28", globalSearch: "x" },
      [],
      3,
      20,
    );

    expect(squash(rowsCall()[0])).toContain("LIMIT $4 OFFSET $5");
    expect(rowsCall()[1]).toEqual([["zebra42"], "2026-02-28", "x", 20, 40]);
    // The count uses the same filter, without paging.
    expect(countCall()[1]).toEqual([["zebra42"], "2026-02-28", "x"]);
    expect(squash(countCall()[0])).toContain(
      "WHERE col_bmcrf_status__c = ANY($1::text[])",
    );
    expect(String(rowsCall()[0])).not.toContain("zebra42");
  });

  it("sorts newest first by default, with col_id as a tiebreaker", async () => {
    await model.getPaymentTicketsModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_bmcrf_createddateclone__c DESC NULLS LAST, col_id ASC LIMIT",
    );
  });

  it("maps sort columns to their DB columns in the given order", async () => {
    await model.getPaymentTicketsModel(
      noFilters,
      [
        { col: "client", dir: "asc" },
        { col: "ticketNumber", dir: "desc" },
      ],
      1,
      10,
    );

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_bmcrf_client_name__c ASC NULLS LAST, col_bmcrf_ticket_number__c DESC NULLS LAST, col_id ASC",
    );
  });

  it.each([
    ["ticketNumber", "col_bmcrf_ticket_number__c"],
    ["client", "col_bmcrf_client_name__c"],
    ["countryStation", "col_bmcrf_bu_country_station__c"],
    ["paymentPriority", "col_bmcrf_payment_priority__c"],
    ["team", "col_bmcrf_team__c"],
    ["assignedUser", "col_bmcrf_assigned_user__c"],
    ["status", "col_bmcrf_status__c"],
    ["createdDate", "col_bmcrf_createddateclone__c"],
  ] as [PaymentTicketSortCol, string][])("sorts %s by %s", async (col, column) => {
    await model.getPaymentTicketsModel(noFilters, [{ col, dir: "asc" }], 1, 10);

    expect(squash(rowsCall()[0])).toContain(`ORDER BY ${column} ASC NULLS LAST, col_id ASC`);
  });

  it("parses a zero count", async () => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)") ? queryResult([{ total: "0" }]) : queryResult([]),
    );

    await expect(model.getPaymentTicketsModel(noFilters, [], 5, 10)).resolves.toEqual({
      rows: [],
      total: 0,
    });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getPaymentTicketsModel(noFilters, [], 1, 10)).rejects.toThrow("db down");
  });
});

describe("getPaymentTicketDistinctModel", () => {
  it.each([
    ["team", "col_bmcrf_team__c"],
    ["status", "col_bmcrf_status__c"],
    ["client", "col_bmcrf_client_name__c"],
  ] as const)("lists distinct non-empty %s values A–Z", async (dropdown, column) => {
    query.mockResolvedValue(queryResult([{ value: "A" }, { value: "B" }]));

    await expect(model.getPaymentTicketDistinctModel(dropdown, noFilters)).resolves.toEqual([
      "A",
      "B",
    ]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toBe(
      `SELECT DISTINCT ${column} AS value FROM gost.tbl_gost_stl_payment_ticket WHERE NULLIF(TRIM(${column}), '') IS NOT NULL ORDER BY value`,
    );
    expect(params).toEqual([]);
  });

  it("is narrowed by the other filters and the search, but not by its own selection", async () => {
    query.mockResolvedValue(queryResult([]));

    await model.getPaymentTicketDistinctModel("status", {
      team: ["T"],
      status: ["zebra42"],
      client: ["C"],
      createdDateFrom: "2026-01-01",
      globalSearch: "word",
    });

    const [sql, params] = query.mock.calls[0]!;
    expect(params).toEqual([["T"], ["C"], "2026-01-01", "word"]);
    expect(squash(sql)).not.toContain("col_bmcrf_status__c = ANY");
    expect(squash(sql)).toContain("col_payment_ticket_search_vector @@");
  });

  it("returns an empty list when nothing matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getPaymentTicketDistinctModel("team", noFilters)).resolves.toEqual([]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getPaymentTicketDistinctModel("client", noFilters)).rejects.toThrow(
      "db down",
    );
  });
});

describe("detail queries", () => {
  beforeEach(() => {
    query.mockResolvedValue(queryResult([]));
  });

  it("queryPaymentTicketDetails matches col_id with a bound param", async () => {
    const result = queryResult([{ id: "PT1" }]);
    query.mockResolvedValue(result);

    await expect(model.queryPaymentTicketDetails("zebra42")).resolves.toBe(result);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_payment_ticket pt WHERE pt.col_id = $1 LIMIT 1",
    );
    expect(squash(sql)).toContain('pt.col_bmcrf_createddateclone__c::text AS "Created Date"');
    expect(squash(sql)).toContain('pt.col_approver_comments AS "Approver\'s Comments"');
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("queryPendingPayments pages the lines of one ticket with bound LIMIT/OFFSET and a stable order", async () => {
    await model.queryPendingPayments("zebra42", 10, 20);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_pending_payment pp WHERE pp.col_bmcrf_stl_payment_ticket__c = $1",
    );
    expect(squash(sql)).toContain(
      "ORDER BY pp.col_createddate ASC, pp.col_id ASC LIMIT $2 OFFSET $3",
    );
    expect(squash(sql)).toContain('pp.col_bmcrf_cuit__c::text AS "CUIT"');
    expect(String(sql)).not.toContain("zebra42");
    expect(params).toEqual(["zebra42", 10, 20]);
  });

  it("countPendingPayments counts the lines of one ticket", async () => {
    await model.countPendingPayments("zebra42");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toBe(
      'SELECT COUNT(*) AS "total" FROM gost.tbl_gost_stl_pending_payment pp WHERE pp.col_bmcrf_stl_payment_ticket__c = $1',
    );
    expect(params).toEqual(["zebra42"]);
  });

  it("queryPendingPaymentDetails binds the id and returns all 15 bank slots", async () => {
    await model.queryPendingPaymentDetails("zebra42");

    const [sql, params] = query.mock.calls[0]!;
    const text = String(sql);
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_pending_payment pp WHERE");
    expect(squash(sql)).toContain("= $1 LIMIT 1");
    expect(squash(sql)).toContain('pp.col_bmcrf_createddateclone__c::text AS "Created Date"');
    expect(text.match(/AS "Bank Account \d+"/g)).toHaveLength(15);
    expect(text.match(/AS "Quantity \d+"/g)).toHaveLength(15);
    expect(text.match(/AS "Payment Detail \d+"/g)).toHaveLength(15);
    expect(text).not.toContain("zebra42");
    expect(params).toEqual(["zebra42"]);
  });

  it("getAttachmentsModel returns the attachments of the ticket, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "A1" }]));

    await expect(model.getAttachmentsModel("zebra42")).resolves.toEqual([{ attachmentId: "A1" }]);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_attachment WHERE col_parentid = $1",
    );
    expect(squash(sql)).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(squash(sql)).toContain('col_bodylength::double precision AS "size"');
    expect(params).toEqual(["zebra42"]);
  });

  it("getAttachmentViewLogsModel returns the view logs of the ticket's attachments, newest first", async () => {
    const logs = [{ attachmentId: "A1", userName: "u1", viewedAt: "2026-11-10T10:00:00" }];
    query.mockResolvedValue(queryResult(logs));

    await expect(model.getAttachmentViewLogsModel("zebra42")).resolves.toEqual(logs);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_attachment_view_logs");
    expect(squash(sql)).toContain(
      "WHERE col_attachment_id IN ( SELECT col_id FROM gost.tbl_gost_attachment WHERE col_parentid = $1 )",
    );
    expect(squash(sql)).toContain('to_json(col_viewed_at) AS "viewedAt"');
    expect(squash(sql)).toContain("ORDER BY col_viewed_at DESC");
    expect(params).toEqual(["zebra42"]);
  });

  it("queryPaymentTicketHistory reads the history table newest first", async () => {
    await model.queryPaymentTicketHistory("zebra42");

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain(
      "FROM gost.tbl_gost_stl_payment_ticket__history h WHERE h.col_parentid = $1",
    );
    expect(squash(sql)).toContain(
      "ORDER BY h.col_createddate DESC, h.col_seq DESC, h.col_historyid DESC",
    );
    expect(params).toEqual(["zebra42"]);
  });

  it.each([
    ["queryPaymentTicketDetails", () => model.queryPaymentTicketDetails("PT1")],
    ["queryPendingPayments", () => model.queryPendingPayments("PT1", 10, 0)],
    ["queryPendingPaymentDetails", () => model.queryPendingPaymentDetails("PT1")],
    ["countPendingPayments", () => model.countPendingPayments("PT1")],
    ["getAttachmentsModel", () => model.getAttachmentsModel("PT1")],
    ["getAttachmentViewLogsModel", () => model.getAttachmentViewLogsModel("PT1")],
    ["queryPaymentTicketHistory", () => model.queryPaymentTicketHistory("PT1")],
  ])("%s propagates a DB error", async (_name, run) => {
    query.mockRejectedValue(new Error("db down"));

    await expect(run()).rejects.toThrow("db down");
  });
});
