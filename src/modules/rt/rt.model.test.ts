import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryResult } from "../../test/helpers.js";
import type { RtFilters, RtSortItem } from "./rt.types.js";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));

vi.mock("../../config/db.js", () => ({
  default: () => ({ query }),
  getPool: () => ({ query }),
}));

const model = await import("./rt.model.js");

const noFilters: RtFilters = { team: [], status: [], client: [] };

/** Collapses whitespace so assertions don't depend on SQL indentation. */
const squash = (sql: unknown) => String(sql).replace(/\s+/g, " ").trim();

const TICKET_ID = "a0B5g00000ZebrA42Q";

describe("buildRtWhere", () => {
  it("returns no WHERE clause and no params when there are no filters", () => {
    expect(model.buildRtWhere(noFilters)).toEqual({
      where: "",
      params: [],
    });
  });

  it("numbers placeholders in order and never puts values in the SQL text", () => {
    const { where, params } = model.buildRtWhere({
      team: ["zebra42team"],
      status: ["Open", "Closed"],
      client: ["O'Brien; DROP TABLE x"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "zebra42",
    });

    expect(where).toContain("col_ownerid = ANY($1::text[])");
    expect(where).toContain("col_bmcrf_estado__c = ANY($2::text[])");
    expect(where).toContain("col_bmcrf_cliente_emisor_name__c = ANY($3::text[])");
    expect(where).toContain("col_createddate >= $4::date");
    expect(where).toContain("col_createddate < $5::date + 1");
    expect(where).toContain("col_rt_search_vector @@");
    expect(where).not.toContain("O'Brien");
    expect(where).not.toContain("zebra42");
    expect(where).not.toContain("2026-");
    expect(where).not.toContain("Open");
    expect(params).toEqual([
      ["zebra42team"],
      ["Open", "Closed"],
      ["O'Brien; DROP TABLE x"],
      "2026-01-01",
      "2026-12-31",
      "zebra42",
    ]);
  });

  it("joins every rule with AND", () => {
    const { where } = model.buildRtWhere({ ...noFilters, team: ["A"], client: ["B"] });

    expect(where).toBe(
      "WHERE col_ownerid = ANY($1::text[]) AND col_bmcrf_cliente_emisor_name__c = ANY($2::text[])",
    );
  });

  it("supports a from-only date range", () => {
    const { where, params } = model.buildRtWhere({ ...noFilters, createdDateFrom: "2026-06-01" });

    expect(where).toBe("WHERE col_createddate >= $1::date");
    expect(params).toEqual(["2026-06-01"]);
  });

  it("supports a to-only date range that includes the whole 'to' day", () => {
    const { where, params } = model.buildRtWhere({ ...noFilters, createdDateTo: "2026-06-30" });

    expect(where).toBe("WHERE col_createddate < $1::date + 1");
    expect(params).toEqual(["2026-06-30"]);
  });

  it.each(["team", "status", "client"] as const)(
    "leaves out the %s selection when building that dropdown's own options",
    (dropdown) => {
      const filters: RtFilters = { team: ["T"], status: ["S"], client: ["C"] };
      const { where, params } = model.buildRtWhere(filters, dropdown);

      expect(params).toEqual([["T"], ["S"], ["C"]].filter((p) => p[0] !== filters[dropdown][0]));
      expect(where).toContain("$2::text[]");
      expect(where).not.toContain("$3");
    },
  );

  it("still applies dates and search when ignoring a dropdown", () => {
    const { params } = model.buildRtWhere(
      { team: ["T"], status: [], client: [], createdDateFrom: "2026-01-01", globalSearch: "abc" },
      "team",
    );

    expect(params).toEqual(["2026-01-01", "abc"]);
  });

  it.each([
    ["undefined", undefined],
    ["empty", ""],
    ["punctuation only", " --- !!! "],
    ["symbols only", "%_*'\""],
  ])("adds no search rule for a %s search", (_label, globalSearch) => {
    const { where, params } = model.buildRtWhere({ ...noFilters, globalSearch });

    expect(where).not.toContain("search_vector");
    expect(params).toEqual([]);
  });

  it.each([["ñandú"], ["123"], ["RT-000001"]])("searches %s (letters or digits)", (text) => {
    const { params } = model.buildRtWhere({ ...noFilters, globalSearch: text });

    expect(params).toEqual([text]);
  });

  it("searches whole words with plainto_tsquery, and dates as a phrase", () => {
    const { where } = model.buildRtWhere({ ...noFilters, globalSearch: "zebra42" });

    expect(squash(where)).toContain(
      "col_rt_search_vector @@ (CASE WHEN $1 ~ '^[0-9]{4}([-/. ][0-9]{1,2}){1,2}$' THEN phraseto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) ELSE plainto_tsquery('simple', regexp_replace($1, '[^[:alnum:]]+', ' ', 'g')) END)",
    );
  });

  it("uses the next placeholder number for the search after other filters", () => {
    const { where } = model.buildRtWhere({ ...noFilters, status: ["S"], globalSearch: "x" });

    expect(where).toContain("WHEN $2 ~");
    expect(where).toContain("regexp_replace($2,");
  });
});

describe("getRtListModel", () => {
  beforeEach(() => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)")
        ? queryResult([{ total: "25" }])
        : queryResult([{ id: "R1", ticketNumber: "RT-1" }]),
    );
  });

  const rowsCall = () => query.mock.calls.find((c) => !String(c[0]).includes("COUNT(*)"))!;
  const countCall = () => query.mock.calls.find((c) => String(c[0]).includes("COUNT(*)"))!;

  it("returns the page of rows and the total as a number, running both queries", async () => {
    await expect(model.getRtListModel(noFilters, [], 1, 10)).resolves.toEqual({
      rows: [{ id: "R1", ticketNumber: "RT-1" }],
      total: 25,
    });
    expect(query).toHaveBeenCalledTimes(2);
  });

  it("selects the landing columns from the GOST_SCHEMA table", async () => {
    await model.getRtListModel(noFilters, [], 1, 10);

    const sql = squash(rowsCall()[0]);
    expect(sql).toContain('col_id AS "id"');
    expect(sql).toContain('col_name AS "ticketNumber"');
    expect(sql).toContain('col_bmcrf_cliente_emisor_name__c AS "issuerClient"');
    expect(sql).toContain('col_ownerid AS "team"');
    expect(sql).toContain('col_bmcrf_assigned_user__c AS "assignedUser"');
    expect(sql).toContain('col_bmcrf_estado__c AS "status"');
    expect(sql).toContain('col_createddate AS "createdDate"');
    expect(sql).toContain("FROM gost.tbl_gost_stl_rt");
    expect(squash(countCall()[0])).toBe(
      "SELECT COUNT(*) AS total FROM gost.tbl_gost_stl_rt",
    );
  });

  it("puts LIMIT/OFFSET at $1/$2 when there are no filters", async () => {
    await model.getRtListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain("LIMIT $1 OFFSET $2");
    expect(rowsCall()[1]).toEqual([10, 0]);
    expect(countCall()[1]).toEqual([]);
  });

  it("puts LIMIT/OFFSET after the filter params and computes the offset", async () => {
    await model.getRtListModel(
      { ...noFilters, team: ["A"], createdDateTo: "2026-01-31", globalSearch: "zebra42" },
      [],
      3,
      20,
    );

    expect(squash(rowsCall()[0])).toContain("LIMIT $4 OFFSET $5");
    expect(rowsCall()[1]).toEqual([["A"], "2026-01-31", "zebra42", 20, 40]);
    expect(String(rowsCall()[0])).not.toContain("zebra42");
    // The count uses the same filter, without paging.
    expect(countCall()[1]).toEqual([["A"], "2026-01-31", "zebra42"]);
    expect(squash(countCall()[0])).toContain("WHERE col_ownerid");
    expect(squash(countCall()[0])).not.toContain("LIMIT");
  });

  it("sorts newest first by default, with col_id as a tiebreaker", async () => {
    await model.getRtListModel(noFilters, [], 1, 10);

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_createddate DESC NULLS LAST, col_id ASC LIMIT",
    );
  });

  it("maps every sort column to its DB column in the given order", async () => {
    const sort: RtSortItem[] = [
      { col: "issuerClient", dir: "asc" },
      { col: "ticketNumber", dir: "desc" },
      { col: "team", dir: "asc" },
      { col: "assignedUser", dir: "desc" },
      { col: "status", dir: "asc" },
    ];
    await model.getRtListModel(noFilters, sort, 1, 10);

    expect(squash(rowsCall()[0])).toContain(
      "ORDER BY col_bmcrf_cliente_emisor_name__c ASC NULLS LAST, col_name DESC NULLS LAST, col_ownerid ASC NULLS LAST, col_bmcrf_assigned_user__c DESC NULLS LAST, col_bmcrf_estado__c ASC NULLS LAST, col_id ASC",
    );
  });

  it("sorts by createdDate ascending when asked", async () => {
    await model.getRtListModel(noFilters, [{ col: "createdDate", dir: "asc" }], 1, 10);

    expect(squash(rowsCall()[0])).toContain("ORDER BY col_createddate ASC NULLS LAST, col_id ASC");
  });

  it("returns total 0 from a '0' count", async () => {
    query.mockImplementation(async (sql: string) =>
      sql.includes("COUNT(*)") ? queryResult([{ total: "0" }]) : queryResult([]),
    );

    await expect(model.getRtListModel(noFilters, [], 5, 10)).resolves.toEqual({
      rows: [],
      total: 0,
    });
    expect(rowsCall()[1]).toEqual([10, 40]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getRtListModel(noFilters, [], 1, 10)).rejects.toThrow("db down");
  });
});

describe("getRtDistinctModel", () => {
  it.each([
    ["team", "col_ownerid"],
    ["status", "col_bmcrf_estado__c"],
    ["client", "col_bmcrf_cliente_emisor_name__c"],
  ] as const)("lists distinct non-empty %s values A–Z", async (dropdown, column) => {
    query.mockResolvedValue(queryResult([{ value: "A" }, { value: "B" }]));

    await expect(model.getRtDistinctModel(dropdown, noFilters)).resolves.toEqual(["A", "B"]);

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toBe(
      `SELECT DISTINCT ${column} AS value FROM gost.tbl_gost_stl_rt WHERE NULLIF(TRIM(${column}), '') IS NOT NULL ORDER BY value`,
    );
    expect(query.mock.calls[0]![1]).toEqual([]);
  });

  it("is narrowed by the other filters but not by its own", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(
      model.getRtDistinctModel("status", {
        team: ["T"],
        status: ["S"],
        client: [],
        globalSearch: "zebra42",
      }),
    ).resolves.toEqual([]);

    const [sql, params] = query.mock.calls[0]!;
    expect(params).toEqual([["T"], "zebra42"]);
    expect(squash(sql)).not.toContain("col_bmcrf_estado__c = ANY");
    expect(squash(sql)).toContain("col_ownerid = ANY($1::text[])");
    expect(String(sql)).not.toContain("zebra42");
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getRtDistinctModel("team", noFilters)).rejects.toThrow("db down");
  });
});

describe("getRtTicketDetailsModel", () => {
  it("returns the ticket row, matched on col_id with a bound param", async () => {
    const row = { ticketId: TICKET_ID, ticketNumber: "RT-1" };
    query.mockResolvedValue(queryResult([row]));

    await expect(model.getRtTicketDetailsModel(TICKET_ID)).resolves.toEqual(row);

    const [sql, params] = query.mock.calls[0]!;
    expect(squash(sql)).toContain("FROM gost.tbl_gost_stl_rt WHERE col_id = $1");
    expect(String(sql)).not.toContain(TICKET_ID);
    expect(params).toEqual([TICKET_ID]);
  });

  it("maps the data team's columns, with the kilograms as text", async () => {
    query.mockResolvedValue(queryResult([{ ticketId: TICKET_ID }]));

    await model.getRtTicketDetailsModel(TICKET_ID);

    const sql = squash(query.mock.calls[0]![0]);
    expect(sql).toContain('col_id AS "ticketId"');
    expect(sql).toContain('col_name AS "ticketNumber"');
    expect(sql).toContain('col_bmcrf_acopio__c AS "collection"');
    expect(sql).toContain('col_bmcrf_cliente_receptor_name__c AS "receiverClient"');
    expect(sql).toContain(
      'col_bmcrf_kilos_totals_a_transferir__c::text AS "totalKilogramsToTransfer"',
    );
    expect(sql).toContain('col_createddate AS "creationDate"');
    expect(sql).toContain('col_ownerid AS "assignedEquipment"');
    expect(sql).toContain('col_bmcrf_j7_d__c AS "j7D"');
    expect(sql).toContain('col_bmcrf_estado__c AS "status"');
    expect(sql).toContain('col_bmcrf_control_observation__c AS "controlObservation"');
    expect(sql.match(/ AS "/g)).toHaveLength(27);
  });

  it("returns NOT_FOUND when no ticket matches", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getRtTicketDetailsModel("missing")).resolves.toEqual({ error: "NOT_FOUND" });
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getRtTicketDetailsModel(TICKET_ID)).rejects.toThrow("db down");
  });
});

describe("getRtAttachmentsModel", () => {
  it("returns the attachments of the ticket, newest first", async () => {
    query.mockResolvedValue(queryResult([{ attachmentId: "A1" }, { attachmentId: "A2" }]));

    await expect(model.getRtAttachmentsModel(TICKET_ID)).resolves.toEqual([
      { attachmentId: "A1" },
      { attachmentId: "A2" },
    ]);

    const [sql, params] = query.mock.calls[0]!;
    const s = squash(sql);
    expect(s).toContain(
      "FROM gost.tbl_gost_attachment WHERE col_parentid = $1",
    );
    expect(s).toContain("ORDER BY col_createddate DESC NULLS LAST, col_id");
    expect(s).toContain('col_bodylength::double precision AS "size"');
    expect(s).toContain('col_s3relativepath AS "relativePath"');
    expect(String(sql)).not.toContain(TICKET_ID);
    expect(params).toEqual([TICKET_ID]);
  });

  it("returns an empty list when the ticket has no attachments", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getRtAttachmentsModel(TICKET_ID)).resolves.toEqual([]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getRtAttachmentsModel(TICKET_ID)).rejects.toThrow("db down");
  });
});

describe("getRtHistoryModel", () => {
  it("reads the history table newest first, col_seq breaking ties", async () => {
    const rows = [{ createdDate: null, createdByName: "U", action: "Created." }];
    query.mockResolvedValue(queryResult(rows));

    await expect(model.getRtHistoryModel(TICKET_ID)).resolves.toEqual(rows);

    const [sql, params] = query.mock.calls[0]!;
    const s = squash(sql);
    expect(s).toContain("FROM gost.tbl_gost_bmcrf_stl_rt__history WHERE col_parentid = $1");
    expect(s).toContain("ORDER BY col_createddate DESC NULLS LAST, col_seq DESC");
    expect(s).toContain('col_createdbyname AS "createdByName"');
    expect(s).toContain('col_action AS "action"');
    expect(String(sql)).not.toContain(TICKET_ID);
    expect(params).toEqual([TICKET_ID]);
  });

  it("returns an empty list for an unknown ticket", async () => {
    query.mockResolvedValue(queryResult([]));

    await expect(model.getRtHistoryModel("missing")).resolves.toEqual([]);
  });

  it("propagates a DB error", async () => {
    query.mockRejectedValue(new Error("db down"));

    await expect(model.getRtHistoryModel(TICKET_ID)).rejects.toThrow("db down");
  });
});
