import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import { DAILY_ACTION_SORTABLE_COLS } from "./daily-action-entries.types.js";
import {
  getDailyActionFilterOptionsSchema,
  getDailyActionListSchema,
  getTicketDetailsSchema,
  getTicketListSchema,
} from "./daily-action-entries.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

describe("getDailyActionListSchema", () => {
  it("fills defaults for an empty body", () => {
    expect(check(getDailyActionListSchema, {}).value).toEqual({
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      subsidiary: [],
    });
  });

  it("accepts a full valid body, converts and trims values, and drops unknown fields", () => {
    const { error, value } = check(getDailyActionListSchema, {
      page: "2",
      pageSize: 100,
      sort: [{ col: "farmerName", dir: "DESC" }],
      team: [" Team A "],
      status: "Open",
      subsidiary: ["Argentina", "Brazil"],
      farmerName: "  Juan Pérez  ",
      assignedUser: " user@cargill.com ",
      createdDateFrom: "2026-01-01",
      createdDateTo: " 2026-12-31 ",
      globalSearch: "  DAT-000001  ",
      unknown: true,
      col_isdeleted: true,
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      pageSize: 100,
      sort: [{ col: "farmerName", dir: "desc" }],
      team: ["Team A"],
      status: ["Open"], // a single string becomes a one-item list
      subsidiary: ["Argentina", "Brazil"],
      farmerName: "Juan Pérez",
      assignedUser: "user@cargill.com",
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "DAT-000001",
    });
  });

  it("accepts page/pageSize at their bounds", () => {
    expect(check(getDailyActionListSchema, { page: 1, pageSize: 1 }).error).toBeUndefined();
    expect(check(getDailyActionListSchema, { page: 99999, pageSize: 100 }).error).toBeUndefined();
  });

  it("allows empty text boxes and an empty search (meaning no filter)", () => {
    const { error, value } = check(getDailyActionListSchema, {
      farmerName: "",
      assignedUser: "",
      globalSearch: "",
    });

    expect(error).toBeUndefined();
    expect(value).toMatchObject({ farmerName: "", assignedUser: "", globalSearch: "" });
  });

  it("trims whitespace-only text boxes to an empty string", () => {
    const { error, value } = check(getDailyActionListSchema, {
      farmerName: "   ",
      assignedUser: "\t",
    });

    expect(error).toBeUndefined();
    expect(value).toMatchObject({ farmerName: "", assignedUser: "" });
  });

  it("keeps LIKE wildcards and quotes in free-text filters as plain text", () => {
    const { error, value } = check(getDailyActionListSchema, {
      farmerName: "50%_O'Brien",
      assignedUser: "a_b%",
    });

    expect(error).toBeUndefined();
    expect(value).toMatchObject({ farmerName: "50%_O'Brien", assignedUser: "a_b%" });
  });

  it("accepts every sortable column (asc and desc) and up to 5 sort items", () => {
    for (const col of DAILY_ACTION_SORTABLE_COLS) {
      expect(
        check(getDailyActionListSchema, { sort: [{ col, dir: "asc" }] }).error,
      ).toBeUndefined();
      expect(
        check(getDailyActionListSchema, { sort: [{ col, dir: "desc" }] }).error,
      ).toBeUndefined();
    }
    const sort = DAILY_ACTION_SORTABLE_COLS.slice(0, 5).map((col) => ({ col, dir: "Asc" }));
    const { error, value } = check(getDailyActionListSchema, { sort });
    expect(error).toBeUndefined();
    expect(value.sort).toEqual(sort.map(({ col }) => ({ col, dir: "asc" })));
  });

  it("accepts 100 selected values, 255-char values and a 200-char search", () => {
    const { error } = check(getDailyActionListSchema, {
      team: Array(100).fill("T"),
      status: ["s".repeat(255)],
      farmerName: "f".repeat(255),
      assignedUser: "u".repeat(255),
      globalSearch: "g".repeat(200),
    });
    expect(error).toBeUndefined();
  });

  it("accepts a leap day", () => {
    expect(
      check(getDailyActionListSchema, { createdDateFrom: "2028-02-29" }).error,
    ).toBeUndefined();
  });

  it.each([
    ["page 0", { page: 0 }, "page"],
    ["a negative page", { page: -1 }, "page"],
    ["a decimal page", { page: 1.5 }, "page"],
    ["a text page", { page: "first" }, "page"],
    ["a null page", { page: null }, "page"],
    ["pageSize 0", { pageSize: 0 }, "pageSize"],
    ["pageSize 101", { pageSize: 101 }, "pageSize"],
    ["a decimal pageSize", { pageSize: 2.5 }, "pageSize"],
    ["a text pageSize", { pageSize: "ten" }, "pageSize"],
    ["6 sort items", { sort: Array(6).fill({ col: "status", dir: "asc" }) }, "sort"],
    ["an unknown sort column", { sort: [{ col: "col_name", dir: "asc" }] }, "sort.0.col"],
    ["a non-sortable API field", { sort: [{ col: "id", dir: "asc" }] }, "sort.0.col"],
    ["SQL in a sort column", { sort: [{ col: "status; DROP TABLE x", dir: "asc" }] }, "sort.0.col"],
    ["a sort column with wrong case", { sort: [{ col: "FarmerName", dir: "asc" }] }, "sort.0.col"],
    ["SQL in a sort direction", { sort: [{ col: "status", dir: "asc; DROP" }] }, "sort.0.dir"],
    ["an unknown sort direction", { sort: [{ col: "status", dir: "up" }] }, "sort.0.dir"],
    ["a sort item without dir", { sort: [{ col: "status" }] }, "sort.0.dir"],
    ["a sort item without col", { sort: [{ dir: "asc" }] }, "sort.0.col"],
    ["a sort that is not a list", { sort: "status" }, "sort"],
    ["101 selected teams", { team: Array(101).fill("T") }, "team"],
    ["a 256-char status", { status: ["s".repeat(256)] }, "status.0"],
    ["an empty subsidiary value", { subsidiary: [""] }, "subsidiary.0"],
    ["a whitespace-only team value", { team: ["   "] }, "team.0"],
    ["a number in subsidiary", { subsidiary: [5] }, "subsidiary.0"],
    ["a null in status", { status: [null] }, "status.0"],
    ["a 256-char farmerName", { farmerName: "f".repeat(256) }, "farmerName"],
    ["a 256-char assignedUser", { assignedUser: "u".repeat(256) }, "assignedUser"],
    ["a number farmerName", { farmerName: 42 }, "farmerName"],
    ["an array assignedUser", { assignedUser: ["a"] }, "assignedUser"],
    ["a null farmerName", { farmerName: null }, "farmerName"],
    ["a 201-char search", { globalSearch: "a".repeat(201) }, "globalSearch"],
    ["a number search", { globalSearch: 7 }, "globalSearch"],
    ["a DD-MM-YYYY date", { createdDateFrom: "31-12-2026" }, "createdDateFrom"],
    ["a YYYY/MM/DD date", { createdDateFrom: "2026/12/31" }, "createdDateFrom"],
    ["a date without leading zeros", { createdDateFrom: "2026-1-5" }, "createdDateFrom"],
    ["a date with a time", { createdDateFrom: "2026-01-01T00:00:00Z" }, "createdDateFrom"],
    ["an empty date", { createdDateFrom: "" }, "createdDateFrom"],
    ["31 February", { createdDateFrom: "2026-02-31" }, "createdDateFrom"],
    ["29 February in a non-leap year", { createdDateTo: "2026-02-29" }, "createdDateTo"],
    ["31 April", { createdDateTo: "2026-04-31" }, "createdDateTo"],
    ["month 13", { createdDateTo: "2026-13-01" }, "createdDateTo"],
    ["month 00", { createdDateTo: "2026-00-10" }, "createdDateTo"],
    ["day 00", { createdDateTo: "2026-01-00" }, "createdDateTo"],
    ["day 32", { createdDateTo: "2026-01-32" }, "createdDateTo"],
    ["year 0000 (Postgres has no year 0)", { createdDateFrom: "0000-01-01" }, "createdDateFrom"],
    ["a non-string date", { createdDateFrom: 20260101 }, "createdDateFrom"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getDailyActionListSchema, body)).toEqual([field]);
  });

  it("reports every invalid field at once", () => {
    expect(
      errorPaths(getDailyActionListSchema, {
        page: 0,
        pageSize: 101,
        createdDateFrom: "2026-02-30",
        farmerName: "x".repeat(256),
      }),
    ).toEqual(["page", "pageSize", "farmerName", "createdDateFrom"]);
  });

  it("explains the allowed sort columns and the date format", () => {
    const sortMsg = check(getDailyActionListSchema, { sort: [{ col: "x", dir: "asc" }] }).error
      ?.details[0]?.message;
    const dateMsg = check(getDailyActionListSchema, { createdDateFrom: "2026-02-31" }).error
      ?.details[0]?.message;

    expect(sortMsg).toBe(
      '"col" must be one of: ticketNumber, subsidiary, farmerName, createdDate, status, team, assignedUser',
    );
    expect(dateMsg).toBe('"createdDateFrom" must be a date in YYYY-MM-DD format');
  });
});

describe("getDailyActionFilterOptionsSchema", () => {
  it("fills empty dropdown lists for an empty body", () => {
    expect(check(getDailyActionFilterOptionsSchema, {}).value).toEqual({
      team: [],
      status: [],
      subsidiary: [],
    });
  });

  it("has the filters but drops paging and sort fields", () => {
    const { error, value } = check(getDailyActionFilterOptionsSchema, {
      page: 2,
      pageSize: 50,
      sort: [{ col: "status", dir: "asc" }],
      status: "Open",
      farmerName: " Juan ",
      globalSearch: "x",
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      team: [],
      status: ["Open"],
      subsidiary: [],
      farmerName: "Juan",
      globalSearch: "x",
    });
  });

  it("validates dates, lists and text boxes the same way", () => {
    expect(
      errorPaths(getDailyActionFilterOptionsSchema, {
        createdDateTo: "2026-04-31",
        team: Array(101).fill("T"),
        assignedUser: "u".repeat(256),
      }),
    ).toEqual(["team", "assignedUser", "createdDateTo"]);
  });
});

describe("ticketId schemas", () => {
  it.each([
    ["getTicketDetailsSchema", getTicketDetailsSchema],
    ["getTicketListSchema", getTicketListSchema],
  ] as const)("%s requires a trimmed ticketId of at most 255 chars", (_name, schema) => {
    expect(check(schema, { ticketId: "  a0X5e000001AbCdEAK  " }).value.ticketId).toBe(
      "a0X5e000001AbCdEAK",
    );
    expect(errorPaths(schema, {})).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "" })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "   " })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: null })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: 123 })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: ["T1"] })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "x".repeat(256) })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "x".repeat(255) })).toEqual([]);
  });

  it("getTicketDetailsSchema drops unknown fields", () => {
    expect(check(getTicketDetailsSchema, { ticketId: "T1", page: 2, extra: "x" }).value).toEqual({
      ticketId: "T1",
    });
  });

  it("getTicketListSchema defaults page 1 / pageSize 10 and drops unknown fields", () => {
    expect(check(getTicketListSchema, { ticketId: "T1", extra: "x" }).value).toEqual({
      ticketId: "T1",
      page: 1,
      pageSize: 10,
    });
  });

  it("getTicketListSchema converts numeric strings", () => {
    expect(check(getTicketListSchema, { ticketId: "T1", page: "3", pageSize: "25" }).value).toEqual(
      { ticketId: "T1", page: 3, pageSize: 25 },
    );
  });

  it.each([
    ["page 0 and pageSize 101", { page: 0, pageSize: 101 }, ["page", "pageSize"]],
    ["decimal page and pageSize", { page: 1.5, pageSize: 9.9 }, ["page", "pageSize"]],
    ["text page and pageSize", { page: "a", pageSize: "b" }, ["page", "pageSize"]],
    ["pageSize 0", { pageSize: 0 }, ["pageSize"]],
  ])("getTicketListSchema rejects %s", (_label, body, fields) => {
    expect(errorPaths(getTicketListSchema, { ticketId: "T1", ...body })).toEqual(fields);
  });

  it("getTicketListSchema accepts the pageSize bounds", () => {
    expect(errorPaths(getTicketListSchema, { ticketId: "T1", page: 1, pageSize: 1 })).toEqual([]);
    expect(errorPaths(getTicketListSchema, { ticketId: "T1", page: 500, pageSize: 100 })).toEqual(
      [],
    );
  });
});
