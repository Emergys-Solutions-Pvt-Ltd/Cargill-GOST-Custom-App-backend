import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import { SEC_TICKET_SORTABLE_COLS } from "./secondary-school-payment.types.js";
import {
  getElevatorDetailsSchema,
  getSecTicketFilterOptionsSchema,
  getSecTicketsSchema,
  sspTicketIdSchema,
} from "./secondary-school-payment.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

describe("getSecTicketsSchema", () => {
  it("fills defaults for an empty body", () => {
    expect(check(getSecTicketsSchema, {}).value).toEqual({
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      beneficiary: [],
    });
  });

  it("accepts a full valid body, trims values and drops unknown fields", () => {
    const { error, value } = check(getSecTicketsSchema, {
      page: "2",
      pageSize: 100,
      sort: [{ col: "broker", dir: "DESC" }],
      team: [" Team A "],
      status: "Pendiente",
      beneficiary: ["Ben 1", "Ben 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: " 2026-12-31 ",
      globalSearch: "  PSE-000010  ",
      spptTicketId: "ignored",
      unknown: true,
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      pageSize: 100,
      sort: [{ col: "broker", dir: "desc" }],
      team: ["Team A"],
      status: ["Pendiente"], // a single string becomes a one-item list
      beneficiary: ["Ben 1", "Ben 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "PSE-000010",
    });
  });

  it("allows an empty globalSearch and a 200-char one", () => {
    expect(check(getSecTicketsSchema, { globalSearch: "" }).error).toBeUndefined();
    expect(check(getSecTicketsSchema, { globalSearch: "a".repeat(200) }).error).toBeUndefined();
  });

  it("accepts page/pageSize at their bounds", () => {
    expect(errorPaths(getSecTicketsSchema, { page: 1, pageSize: 1 })).toEqual([]);
    expect(errorPaths(getSecTicketsSchema, { page: 99999, pageSize: 100 })).toEqual([]);
  });

  it("accepts every sortable column", () => {
    for (const col of SEC_TICKET_SORTABLE_COLS) {
      expect(check(getSecTicketsSchema, { sort: [{ col, dir: "asc" }] }).error).toBeUndefined();
    }
  });

  it("accepts up to 5 sort items", () => {
    const sort = SEC_TICKET_SORTABLE_COLS.slice(0, 5).map((col) => ({ col, dir: "desc" }));
    expect(check(getSecTicketsSchema, { sort }).error).toBeUndefined();
  });

  it("accepts 100 selected values and 255-char values", () => {
    expect(
      errorPaths(getSecTicketsSchema, {
        team: Array(100).fill("T"),
        beneficiary: ["b".repeat(255)],
      }),
    ).toEqual([]);
  });

  it("accepts a leap day", () => {
    expect(check(getSecTicketsSchema, { createdDateFrom: "2028-02-29" }).error).toBeUndefined();
  });

  it.each([
    ["page 0", { page: 0 }, "page"],
    ["a negative page", { page: -1 }, "page"],
    ["a decimal page", { page: 1.5 }, "page"],
    ["a text page", { page: "first" }, "page"],
    ["pageSize 0", { pageSize: 0 }, "pageSize"],
    ["pageSize 101", { pageSize: 101 }, "pageSize"],
    ["a decimal pageSize", { pageSize: 2.5 }, "pageSize"],
    ["a text pageSize", { pageSize: "ten" }, "pageSize"],
    ["6 sort items", { sort: Array(6).fill({ col: "status", dir: "asc" }) }, "sort"],
    ["an unknown sort column", { sort: [{ col: "createdAt", dir: "asc" }] }, "sort.0.col"],
    ["a DB column name as sort column", { sort: [{ col: "col_name", dir: "asc" }] }, "sort.0.col"],
    ["SQL in a sort column", { sort: [{ col: "status; DROP TABLE x", dir: "asc" }] }, "sort.0.col"],
    ["a sort item without col", { sort: [{ dir: "asc" }] }, "sort.0.col"],
    ["an unknown sort direction", { sort: [{ col: "status", dir: "up" }] }, "sort.0.dir"],
    ["SQL in a sort direction", { sort: [{ col: "status", dir: "asc; --" }] }, "sort.0.dir"],
    ["a sort item without dir", { sort: [{ col: "status" }] }, "sort.0.dir"],
    ["a sort that is not a list", { sort: "status" }, "sort"],
    ["101 selected teams", { team: Array(101).fill("T") }, "team"],
    ["a 256-char status", { status: ["s".repeat(256)] }, "status.0"],
    ["a number in beneficiary", { beneficiary: [5] }, "beneficiary.0"],
    ["an object as team", { team: { a: 1 } }, "team"],
    ["a 201-char search", { globalSearch: "a".repeat(201) }, "globalSearch"],
    ["a number as search", { globalSearch: 42 }, "globalSearch"],
    ["a DD-MM-YYYY date", { createdDateFrom: "31-12-2026" }, "createdDateFrom"],
    ["a YYYY/MM/DD date", { createdDateFrom: "2026/12/31" }, "createdDateFrom"],
    ["a date with a time", { createdDateFrom: "2026-01-01T00:00:00Z" }, "createdDateFrom"],
    ["a one-digit month", { createdDateFrom: "2026-1-01" }, "createdDateFrom"],
    ["an empty date", { createdDateFrom: "" }, "createdDateFrom"],
    ["31 February", { createdDateFrom: "2026-02-31" }, "createdDateFrom"],
    ["29 February in a non-leap year", { createdDateTo: "2026-02-29" }, "createdDateTo"],
    ["31 April", { createdDateTo: "2026-04-31" }, "createdDateTo"],
    ["month 13", { createdDateTo: "2026-13-01" }, "createdDateTo"],
    ["month 00", { createdDateTo: "2026-00-10" }, "createdDateTo"],
    ["day 00", { createdDateTo: "2026-01-00" }, "createdDateTo"],
    ["year 0000 (Postgres has no year 0)", { createdDateFrom: "0000-01-01" }, "createdDateFrom"],
    ["a non-string date", { createdDateFrom: 20260101 }, "createdDateFrom"],
    ["a null date", { createdDateTo: null }, "createdDateTo"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getSecTicketsSchema, body)).toEqual([field]);
  });

  it("reports every invalid field at once", () => {
    expect(
      errorPaths(getSecTicketsSchema, { page: 0, pageSize: 101, createdDateFrom: "2026-02-30" }),
    ).toEqual(["page", "pageSize", "createdDateFrom"]);
  });

  it("explains the allowed sort columns and the date format", () => {
    const sortMsg = check(getSecTicketsSchema, { sort: [{ col: "x", dir: "asc" }] }).error
      ?.details[0]?.message;
    const dateMsg = check(getSecTicketsSchema, { createdDateFrom: "2026-02-31" }).error?.details[0]
      ?.message;

    expect(sortMsg).toContain(
      "ticketNumber, broker, beneficiary, createdDate, status, team, assignedUser",
    );
    expect(dateMsg).toBe('"createdDateFrom" must be a date in YYYY-MM-DD format');
  });
});

describe("getSecTicketFilterOptionsSchema", () => {
  it("fills empty dropdown selections for an empty body", () => {
    expect(check(getSecTicketFilterOptionsSchema, {}).value).toEqual({
      team: [],
      status: [],
      beneficiary: [],
    });
  });

  it("has the filters but drops paging and sort fields", () => {
    const { error, value } = check(getSecTicketFilterOptionsSchema, {
      page: 2,
      pageSize: 5,
      sort: [{ col: "status", dir: "asc" }],
      status: "Pendiente",
      globalSearch: " x ",
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({ team: [], status: ["Pendiente"], beneficiary: [], globalSearch: "x" });
  });

  it("validates dates and lists the same way", () => {
    expect(
      errorPaths(getSecTicketFilterOptionsSchema, {
        createdDateTo: "2026-04-31",
        team: Array(101).fill("T"),
      }),
    ).toEqual(["team", "createdDateTo"]);
  });
});

describe("sspTicketIdSchema", () => {
  it("trims the ticketId and drops unknown fields (spptTicketId is not read here)", () => {
    expect(
      check(sspTicketIdSchema, { ticketId: "  a0X5e000001  ", spptTicketId: "x", page: 2 }).value,
    ).toEqual({ ticketId: "a0X5e000001" });
  });

  it.each([
    ["missing", {}],
    ["empty", { ticketId: "" }],
    ["whitespace only", { ticketId: "   " }],
    ["null", { ticketId: null }],
    ["a number", { ticketId: 123 }],
    ["an array", { ticketId: ["a"] }],
    ["256 chars", { ticketId: "x".repeat(256) }],
    ["sent only as spptTicketId", { spptTicketId: "a0X5e000001" }],
  ])("rejects a ticketId that is %s", (_label, body) => {
    expect(errorPaths(sspTicketIdSchema, body)).toEqual(["ticketId"]);
  });

  it("accepts a 255-char ticketId", () => {
    expect(errorPaths(sspTicketIdSchema, { ticketId: "x".repeat(255) })).toEqual([]);
  });
});

describe("getElevatorDetailsSchema", () => {
  it("defaults page 1 / pageSize 10", () => {
    expect(check(getElevatorDetailsSchema, { ticketId: " S1 " }).value).toEqual({
      ticketId: "S1",
      page: 1,
      pageSize: 10,
    });
  });

  it("converts numeric strings", () => {
    expect(
      check(getElevatorDetailsSchema, { ticketId: "S1", page: "3", pageSize: "25" }).value,
    ).toEqual({ ticketId: "S1", page: 3, pageSize: 25 });
  });

  it.each([
    ["page 0", { page: 0 }, ["page"]],
    ["a decimal page", { page: 1.5 }, ["page"]],
    ["a text page", { page: "abc" }, ["page"]],
    ["pageSize 0", { pageSize: 0 }, ["pageSize"]],
    ["pageSize 101", { pageSize: 101 }, ["pageSize"]],
    ["both out of range", { page: 0, pageSize: 101 }, ["page", "pageSize"]],
  ])("rejects %s", (_label, extra, fields) => {
    expect(errorPaths(getElevatorDetailsSchema, { ticketId: "S1", ...extra })).toEqual(fields);
  });

  it.each([
    ["missing", {}],
    ["empty", { ticketId: "" }],
    ["whitespace only", { ticketId: "  " }],
    ["null", { ticketId: null }],
    ["a number", { ticketId: 7 }],
    ["256 chars", { ticketId: "x".repeat(256) }],
  ])("rejects a ticketId that is %s", (_label, body) => {
    expect(errorPaths(getElevatorDetailsSchema, body)).toEqual(["ticketId"]);
  });
});
