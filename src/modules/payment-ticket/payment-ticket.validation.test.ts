import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import {
  getPaginatedTicketSchema,
  getPaymentTicketDetailsSchema,
  getPendingPaymentDetailsSchema,
} from "./payment-ticket.schema.js";
import {
  getPaymentTicketFilterOptionsSchema,
  getPaymentTicketsSchema,
} from "./payment-ticket.validation.js";
import { PAYMENT_TICKET_SORTABLE_COLS } from "./payment-ticket.types.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

describe("getPaymentTicketsSchema", () => {
  it("fills defaults for an empty body", () => {
    expect(check(getPaymentTicketsSchema, {}).value).toEqual({
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      client: [],
    });
  });

  it("accepts a full valid body, converts and trims values, and drops unknown fields", () => {
    const { error, value } = check(getPaymentTicketsSchema, {
      page: "2",
      pageSize: 100,
      sort: [{ col: "paymentPriority", dir: "DESC" }],
      team: [" Team A "],
      status: "Pending",
      client: ["Client 1", "Client 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: " 2026-12-31 ",
      globalSearch: "  PTK-000001  ",
      col_isdeleted: true,
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      pageSize: 100,
      sort: [{ col: "paymentPriority", dir: "desc" }],
      team: ["Team A"],
      status: ["Pending"], // a single string becomes a one-item list
      client: ["Client 1", "Client 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "PTK-000001",
    });
  });

  it("allows an empty globalSearch", () => {
    expect(check(getPaymentTicketsSchema, { globalSearch: "" }).error).toBeUndefined();
  });

  it("accepts every sortable column", () => {
    for (const col of PAYMENT_TICKET_SORTABLE_COLS) {
      expect(check(getPaymentTicketsSchema, { sort: [{ col, dir: "asc" }] }).error).toBeUndefined();
    }
  });

  it("accepts exactly 5 sort items and the page/pageSize bounds", () => {
    const sort = PAYMENT_TICKET_SORTABLE_COLS.slice(0, 5).map((col) => ({ col, dir: "desc" }));

    expect(check(getPaymentTicketsSchema, { sort, page: 1, pageSize: 1 }).error).toBeUndefined();
    expect(check(getPaymentTicketsSchema, { pageSize: 100 }).error).toBeUndefined();
  });

  it("accepts 100 selected values of 255 chars each, and a 200-char search", () => {
    const body = {
      team: Array(100).fill("t".repeat(255)),
      globalSearch: "a".repeat(200),
    };
    expect(check(getPaymentTicketsSchema, body).error).toBeUndefined();
  });

  it("accepts a leap day", () => {
    expect(check(getPaymentTicketsSchema, { createdDateFrom: "2028-02-29" }).error).toBeUndefined();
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
    ["an unknown sort column", { sort: [{ col: "id", dir: "asc" }] }, "sort.0.col"],
    [
      "a DB column name as sort column",
      { sort: [{ col: "col_bmcrf_status__c", dir: "asc" }] },
      "sort.0.col",
    ],
    ["SQL in a sort column", { sort: [{ col: "status; DROP TABLE x", dir: "asc" }] }, "sort.0.col"],
    ["a sort item without col", { sort: [{ dir: "asc" }] }, "sort.0.col"],
    ["an unknown sort direction", { sort: [{ col: "status", dir: "up" }] }, "sort.0.dir"],
    ["SQL in a sort direction", { sort: [{ col: "status", dir: "asc; --" }] }, "sort.0.dir"],
    ["a sort item without dir", { sort: [{ col: "status" }] }, "sort.0.dir"],
    ["a sort that is not a list", { sort: "status" }, "sort"],
    ["101 selected teams", { team: Array(101).fill("T") }, "team"],
    ["a 256-char status", { status: ["s".repeat(256)] }, "status.0"],
    ["a number in client", { client: [5] }, "client.0"],
    ["a null in team", { team: [null] }, "team.0"],
    ["an object as status", { status: { a: 1 } }, "status"],
    ["a 201-char search", { globalSearch: "a".repeat(201) }, "globalSearch"],
    ["a number as search", { globalSearch: 42 }, "globalSearch"],
    ["a DD-MM-YYYY date", { createdDateFrom: "31-12-2026" }, "createdDateFrom"],
    ["a YYYY/MM/DD date", { createdDateFrom: "2026/12/31" }, "createdDateFrom"],
    ["a date with a time", { createdDateFrom: "2026-01-01T00:00:00Z" }, "createdDateFrom"],
    ["a single-digit month", { createdDateFrom: "2026-1-01" }, "createdDateFrom"],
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
    expect(errorPaths(getPaymentTicketsSchema, body)).toEqual([field]);
  });

  it("reports every invalid field at once (abortEarly false)", () => {
    expect(
      errorPaths(getPaymentTicketsSchema, { page: 0, pageSize: 101, createdDateTo: "2026-02-30" }),
    ).toEqual(["page", "pageSize", "createdDateTo"]);
  });

  it("explains the allowed sort columns and the date format", () => {
    const sortMsg = check(getPaymentTicketsSchema, { sort: [{ col: "x", dir: "asc" }] }).error
      ?.details[0]?.message;
    const dateMsg = check(getPaymentTicketsSchema, { createdDateFrom: "2026-02-31" }).error
      ?.details[0]?.message;

    expect(sortMsg).toBe(`"col" must be one of: ${PAYMENT_TICKET_SORTABLE_COLS.join(", ")}`);
    expect(dateMsg).toBe('"createdDateFrom" must be a date in YYYY-MM-DD format');
  });

  it("rejects a blank-only selected value (Joi string() rejects '' after trim)", () => {
    expect(errorPaths(getPaymentTicketsSchema, { team: ["   "] })).toEqual(["team.0"]);
    expect(errorPaths(getPaymentTicketsSchema, { status: [""] })).toEqual(["status.0"]);
  });
});

describe("getPaymentTicketFilterOptionsSchema", () => {
  it("fills empty multi-selects for an empty body", () => {
    expect(check(getPaymentTicketFilterOptionsSchema, {}).value).toEqual({
      team: [],
      status: [],
      client: [],
    });
  });

  it("has the filters but drops paging and sort fields", () => {
    const { error, value } = check(getPaymentTicketFilterOptionsSchema, {
      page: 2,
      pageSize: 5,
      sort: [{ col: "status", dir: "asc" }],
      client: "Client 1",
      createdDateFrom: "2026-03-01",
      globalSearch: " zebra42 ",
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      team: [],
      status: [],
      client: ["Client 1"],
      createdDateFrom: "2026-03-01",
      globalSearch: "zebra42",
    });
  });

  it("validates dates and list sizes the same way", () => {
    expect(
      errorPaths(getPaymentTicketFilterOptionsSchema, {
        createdDateTo: "2026-04-31",
        status: Array(101).fill("S"),
      }),
    ).toEqual(["status", "createdDateTo"]);
  });
});

describe("payment ticket detail schemas", () => {
  it.each([
    ["getPaymentTicketDetailsSchema", getPaymentTicketDetailsSchema],
    ["getPaginatedTicketSchema", getPaginatedTicketSchema],
    ["getPendingPaymentDetailsSchema", getPendingPaymentDetailsSchema],
  ] as const)("%s requires a trimmed ticketId of at most 255 chars", (_name, schema) => {
    expect(check(schema, { ticketId: "  DEMOPTK00000000001  " }).value.ticketId).toBe(
      "DEMOPTK00000000001",
    );
    expect(errorPaths(schema, {})).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "" })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "   " })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: null })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: 123 })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: ["A"] })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "x".repeat(256) })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "x".repeat(255) })).toEqual([]);
  });

  it.each([
    ["getPaymentTicketDetailsSchema", getPaymentTicketDetailsSchema],
    ["getPendingPaymentDetailsSchema", getPendingPaymentDetailsSchema],
  ] as const)("%s drops unknown fields, including paging", (_name, schema) => {
    expect(check(schema, { ticketId: "PT1", page: 2, extra: "x" }).value).toEqual({
      ticketId: "PT1",
    });
  });

  it("getPaginatedTicketSchema defaults page 1 / pageSize 10 and drops unknown fields", () => {
    expect(check(getPaginatedTicketSchema, { ticketId: "PT1", extra: 1 }).value).toEqual({
      ticketId: "PT1",
      page: 1,
      pageSize: 10,
    });
  });

  it("getPaginatedTicketSchema converts numeric strings and accepts the bounds", () => {
    expect(
      check(getPaginatedTicketSchema, { ticketId: "PT1", page: "3", pageSize: "100" }).value,
    ).toEqual({ ticketId: "PT1", page: 3, pageSize: 100 });
    expect(
      check(getPaginatedTicketSchema, { ticketId: "PT1", page: 1, pageSize: 1 }).error,
    ).toBeUndefined();
  });

  it.each([
    ["page 0 and pageSize 101", { page: 0, pageSize: 101 }, ["page", "pageSize"]],
    ["decimals", { page: 1.5, pageSize: 2.5 }, ["page", "pageSize"]],
    ["text", { page: "one", pageSize: "ten" }, ["page", "pageSize"]],
    ["pageSize 0", { pageSize: 0 }, ["pageSize"]],
  ])("getPaginatedTicketSchema rejects %s", (_label, paging, fields) => {
    expect(errorPaths(getPaginatedTicketSchema, { ticketId: "PT1", ...paging })).toEqual(fields);
  });
});
