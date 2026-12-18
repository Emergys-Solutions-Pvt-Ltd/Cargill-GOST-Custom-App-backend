import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import {
  getLsgDetailSchema,
  getLsgFarmerBankAccountsSchema,
  getLsgHistorySchema,
  getLsgStockpilingSchema,
} from "./lsg.schema.js";
import { getLsgFilterOptionsSchema, getLsgListSchema } from "./lsg.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

describe("getLsgListSchema", () => {
  it("fills defaults for an empty body", () => {
    expect(check(getLsgListSchema, {}).value).toEqual({
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      client: [],
    });
  });

  it("accepts a full valid body and drops unknown fields", () => {
    const { error, value } = check(getLsgListSchema, {
      page: "2",
      pageSize: 100,
      sort: [{ col: "status", dir: "ASC" }],
      team: [" Team A "],
      status: "Open",
      client: ["Farmer 1", "Farmer 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: " 2026-12-31 ",
      globalSearch: "  LSG-0001  ",
      unknown: true,
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      pageSize: 100,
      sort: [{ col: "status", dir: "asc" }],
      team: ["Team A"],
      status: ["Open"], // a single string becomes a one-item list
      client: ["Farmer 1", "Farmer 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "LSG-0001",
    });
  });

  it("allows an empty globalSearch", () => {
    expect(check(getLsgListSchema, { globalSearch: "" }).error).toBeUndefined();
  });

  it("accepts every sortable column and up to 5 sort items", () => {
    const sort = ["ticketNumber", "customer", "team", "assignedUser", "status"].map((col) => ({
      col,
      dir: "desc",
    }));
    expect(check(getLsgListSchema, { sort }).error).toBeUndefined();
    expect(
      check(getLsgListSchema, { sort: [{ col: "createdDate", dir: "asc" }] }).error,
    ).toBeUndefined();
  });

  it("accepts a leap day", () => {
    expect(check(getLsgListSchema, { createdDateFrom: "2028-02-29" }).error).toBeUndefined();
  });

  it.each([
    ["page 0", { page: 0 }, "page"],
    ["a decimal page", { page: 1.5 }, "page"],
    ["a text page", { page: "first" }, "page"],
    ["pageSize 0", { pageSize: 0 }, "pageSize"],
    ["pageSize 101", { pageSize: 101 }, "pageSize"],
    ["6 sort items", { sort: Array(6).fill({ col: "status", dir: "asc" }) }, "sort"],
    ["an unknown sort column", { sort: [{ col: "col_name", dir: "asc" }] }, "sort.0.col"],
    ["SQL in a sort column", { sort: [{ col: "status; DROP TABLE x", dir: "asc" }] }, "sort.0.col"],
    ["an unknown sort direction", { sort: [{ col: "status", dir: "up" }] }, "sort.0.dir"],
    ["a sort item without dir", { sort: [{ col: "status" }] }, "sort.0.dir"],
    ["a sort that is not a list", { sort: "status" }, "sort"],
    ["101 selected teams", { team: Array(101).fill("T") }, "team"],
    ["a 256-char status", { status: ["s".repeat(256)] }, "status.0"],
    ["a number in client", { client: [5] }, "client.0"],
    ["a 201-char search", { globalSearch: "a".repeat(201) }, "globalSearch"],
    ["a DD-MM-YYYY date", { createdDateFrom: "31-12-2026" }, "createdDateFrom"],
    ["a date with a time", { createdDateFrom: "2026-01-01T00:00:00Z" }, "createdDateFrom"],
    ["31 February", { createdDateFrom: "2026-02-31" }, "createdDateFrom"],
    ["29 February in a non-leap year", { createdDateTo: "2026-02-29" }, "createdDateTo"],
    ["month 13", { createdDateTo: "2026-13-01" }, "createdDateTo"],
    ["day 00", { createdDateTo: "2026-01-00" }, "createdDateTo"],
    ["year 0000 (Postgres has no year 0)", { createdDateFrom: "0000-01-01" }, "createdDateFrom"],
    ["a non-string date", { createdDateFrom: 20260101 }, "createdDateFrom"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getLsgListSchema, body)).toEqual([field]);
  });

  it("explains the allowed sort columns and the date format", () => {
    const sortMsg = check(getLsgListSchema, { sort: [{ col: "x", dir: "asc" }] }).error?.details[0]
      ?.message;
    const dateMsg = check(getLsgListSchema, { createdDateFrom: "2026-02-31" }).error?.details[0]
      ?.message;

    expect(sortMsg).toContain("ticketNumber, customer, team, assignedUser, status, createdDate");
    expect(dateMsg).toContain("must be a date in YYYY-MM-DD format");
  });
});

describe("getLsgFilterOptionsSchema", () => {
  it("has the filters but drops paging and sort fields", () => {
    const { error, value } = check(getLsgFilterOptionsSchema, {
      page: 2,
      sort: [{ col: "status", dir: "asc" }],
      status: "Open",
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({ team: [], status: ["Open"], client: [] });
  });

  it("validates dates the same way", () => {
    expect(errorPaths(getLsgFilterOptionsSchema, { createdDateTo: "2026-04-31" })).toEqual([
      "createdDateTo",
    ]);
  });
});

describe("LSG detail schemas", () => {
  it.each([
    ["getLsgDetailSchema", getLsgDetailSchema, "ticketId"],
    ["getLsgHistorySchema", getLsgHistorySchema, "ticketId"],
    ["getLsgStockpilingSchema", getLsgStockpilingSchema, "ticketId"],
    ["getLsgFarmerBankAccountsSchema", getLsgFarmerBankAccountsSchema, "FarmerId"],
  ] as const)("%s requires a trimmed id of at most 255 chars", (_name, schema, field) => {
    expect(check(schema, { [field]: "  DEMOLSG00000000001  " }).value[field]).toBe(
      "DEMOLSG00000000001",
    );
    expect(errorPaths(schema, {})).toEqual([field]);
    expect(errorPaths(schema, { [field]: "" })).toEqual([field]);
    expect(errorPaths(schema, { [field]: "   " })).toEqual([field]);
    expect(errorPaths(schema, { [field]: null })).toEqual([field]);
    expect(errorPaths(schema, { [field]: 123 })).toEqual([field]);
    expect(errorPaths(schema, { [field]: "x".repeat(256) })).toEqual([field]);
    expect(errorPaths(schema, { [field]: "x".repeat(255) })).toEqual([]);
  });

  it("getLsgStockpilingSchema defaults page 1 / pageSize 10 and bounds them", () => {
    expect(check(getLsgStockpilingSchema, { ticketId: "L1" }).value).toEqual({
      ticketId: "L1",
      page: 1,
      pageSize: 10,
    });
    expect(errorPaths(getLsgStockpilingSchema, { ticketId: "L1", page: 0, pageSize: 101 })).toEqual(
      ["page", "pageSize"],
    );
  });
});
