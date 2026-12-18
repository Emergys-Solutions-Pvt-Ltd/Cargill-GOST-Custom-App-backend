import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import {
  getRtFilterOptionsSchema,
  getRtHistorySchema,
  getRtListSchema,
  getRtTicketDetailsSchema,
} from "./rt.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

const ID_15 = "a0B5g00000AbCdE";
const ID_18 = "a0B5g00000AbCdEFGH";

describe("getRtListSchema", () => {
  it("fills defaults for an empty body", () => {
    expect(check(getRtListSchema, {}).value).toEqual({
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      client: [],
    });
  });

  it("accepts a full valid body, converts types and drops unknown fields", () => {
    const { error, value } = check(getRtListSchema, {
      page: "2",
      pageSize: 100,
      sort: [{ col: "issuerClient", dir: "DESC" }],
      team: [" Team A "],
      status: "Open",
      client: ["Client 1", "Client 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: " 2026-12-31 ",
      globalSearch: "  RT-000001  ",
      unknown: true,
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      pageSize: 100,
      sort: [{ col: "issuerClient", dir: "desc" }],
      team: ["Team A"],
      status: ["Open"], // a single string becomes a one-item list
      client: ["Client 1", "Client 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "RT-000001",
    });
  });

  it("allows an empty globalSearch and the page/pageSize bounds", () => {
    expect(check(getRtListSchema, { globalSearch: "" }).error).toBeUndefined();
    expect(check(getRtListSchema, { page: 1, pageSize: 1 }).error).toBeUndefined();
    expect(check(getRtListSchema, { pageSize: 100 }).error).toBeUndefined();
    expect(check(getRtListSchema, { globalSearch: "a".repeat(200) }).error).toBeUndefined();
  });

  it("accepts every sortable column and up to 5 sort items", () => {
    const sort = ["ticketNumber", "issuerClient", "team", "assignedUser", "status"].map((col) => ({
      col,
      dir: "asc",
    }));
    expect(check(getRtListSchema, { sort }).error).toBeUndefined();
    expect(
      check(getRtListSchema, { sort: [{ col: "createdDate", dir: "Asc" }] }).value.sort,
    ).toEqual([{ col: "createdDate", dir: "asc" }]);
  });

  it("accepts 100 selected values of up to 255 chars", () => {
    expect(
      check(getRtListSchema, { team: Array(100).fill("T"), status: ["s".repeat(255)] }).error,
    ).toBeUndefined();
  });

  it("accepts a leap day", () => {
    expect(check(getRtListSchema, { createdDateFrom: "2028-02-29" }).error).toBeUndefined();
  });

  it.each([
    ["page 0", { page: 0 }, "page"],
    ["a negative page", { page: -1 }, "page"],
    ["a decimal page", { page: 1.5 }, "page"],
    ["a text page", { page: "first" }, "page"],
    ["pageSize 0", { pageSize: 0 }, "pageSize"],
    ["pageSize 101", { pageSize: 101 }, "pageSize"],
    ["a decimal pageSize", { pageSize: 2.5 }, "pageSize"],
    ["6 sort items", { sort: Array(6).fill({ col: "status", dir: "asc" }) }, "sort"],
    ["an unknown sort column", { sort: [{ col: "col_name", dir: "asc" }] }, "sort.0.col"],
    ["a non-sortable field", { sort: [{ col: "client", dir: "asc" }] }, "sort.0.col"],
    ["SQL in a sort column", { sort: [{ col: "status; DROP TABLE x", dir: "asc" }] }, "sort.0.col"],
    ["a sort item without col", { sort: [{ dir: "asc" }] }, "sort.0.col"],
    ["an unknown sort direction", { sort: [{ col: "status", dir: "up" }] }, "sort.0.dir"],
    ["SQL in a sort direction", { sort: [{ col: "status", dir: "asc;--" }] }, "sort.0.dir"],
    ["a sort item without dir", { sort: [{ col: "status" }] }, "sort.0.dir"],
    ["a sort that is not a list", { sort: "status" }, "sort"],
    ["101 selected teams", { team: Array(101).fill("T") }, "team"],
    ["a 256-char status", { status: ["s".repeat(256)] }, "status.0"],
    ["a number in client", { client: [5] }, "client.0"],
    ["a 201-char search", { globalSearch: "a".repeat(201) }, "globalSearch"],
    ["a numeric search", { globalSearch: 42 }, "globalSearch"],
    ["a DD-MM-YYYY date", { createdDateFrom: "31-12-2026" }, "createdDateFrom"],
    ["a YYYY/MM/DD date", { createdDateFrom: "2026/12/31" }, "createdDateFrom"],
    ["a date without leading zeros", { createdDateFrom: "2026-1-5" }, "createdDateFrom"],
    ["a date with a time", { createdDateFrom: "2026-01-01T00:00:00Z" }, "createdDateFrom"],
    ["31 February", { createdDateFrom: "2026-02-31" }, "createdDateFrom"],
    ["29 February in a non-leap year", { createdDateTo: "2026-02-29" }, "createdDateTo"],
    ["31 April", { createdDateTo: "2026-04-31" }, "createdDateTo"],
    ["month 13", { createdDateTo: "2026-13-01" }, "createdDateTo"],
    ["month 00", { createdDateTo: "2026-00-10" }, "createdDateTo"],
    ["day 00", { createdDateTo: "2026-01-00" }, "createdDateTo"],
    ["year 0000 (Postgres has no year 0)", { createdDateFrom: "0000-01-01" }, "createdDateFrom"],
    ["a non-string date", { createdDateFrom: 20260101 }, "createdDateFrom"],
    ["an empty date", { createdDateTo: "" }, "createdDateTo"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getRtListSchema, body)).toEqual([field]);
  });

  it("reports every invalid field at once", () => {
    expect(errorPaths(getRtListSchema, { page: 0, pageSize: 101, createdDateFrom: "x" })).toEqual([
      "page",
      "pageSize",
      "createdDateFrom",
    ]);
  });

  it("explains the allowed sort columns and the date format", () => {
    const sortMsg = check(getRtListSchema, { sort: [{ col: "x", dir: "asc" }] }).error?.details[0]
      ?.message;
    const dateMsg = check(getRtListSchema, { createdDateFrom: "2026-02-31" }).error?.details[0]
      ?.message;

    expect(sortMsg).toBe(
      '"col" must be one of: ticketNumber, issuerClient, team, assignedUser, status, createdDate',
    );
    expect(dateMsg).toBe('"createdDateFrom" must be a date in YYYY-MM-DD format');
  });
});

describe("getRtFilterOptionsSchema", () => {
  it("fills empty dropdowns for an empty body", () => {
    expect(check(getRtFilterOptionsSchema, {}).value).toEqual({ team: [], status: [], client: [] });
  });

  it("has the filters but drops paging and sort fields", () => {
    const { error, value } = check(getRtFilterOptionsSchema, {
      page: 2,
      pageSize: 10,
      sort: [{ col: "status", dir: "asc" }],
      status: "Open",
      globalSearch: " abc ",
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({ team: [], status: ["Open"], client: [], globalSearch: "abc" });
  });

  it("validates dates and lists the same way", () => {
    expect(
      errorPaths(getRtFilterOptionsSchema, {
        createdDateTo: "2026-04-31",
        team: Array(101).fill("T"),
      }),
    ).toEqual(["team", "createdDateTo"]);
  });
});

describe.each([
  ["getRtTicketDetailsSchema", getRtTicketDetailsSchema],
  ["getRtHistorySchema", getRtHistorySchema],
] as const)("%s", (_name, schema) => {
  it("accepts a 15- or 18-char record id, trimmed, and drops unknown fields", () => {
    expect(check(schema, { ticketId: ID_15 }).value).toEqual({ ticketId: ID_15 });
    expect(check(schema, { ticketId: `  ${ID_18}  `, extra: 1 }).value).toEqual({
      ticketId: ID_18,
    });
  });

  it.each([
    ["missing", {}],
    ["empty", { ticketId: "" }],
    ["whitespace", { ticketId: "   " }],
    ["null", { ticketId: null }],
    ["a number", { ticketId: 123456789012345 }],
    ["14 chars", { ticketId: ID_15.slice(0, 14) }],
    ["16 chars", { ticketId: `${ID_15}X` }],
    ["19 chars", { ticketId: `${ID_18}X` }],
    ["a very long id", { ticketId: "x".repeat(300) }],
    ["punctuation", { ticketId: "a0B5g00000AbC-E" }],
    ["SQL", { ticketId: "' OR 1=1 --xxxxx" }],
    ["a non-ASCII letter", { ticketId: "a0B5g00000AbCdñ" }],
  ])("rejects a ticketId that is %s", (_label, body) => {
    expect(errorPaths(schema, body)).toEqual(["ticketId"]);
  });

  it("explains the id format", () => {
    expect(check(schema, { ticketId: "abc" }).error?.details[0]?.message).toBe(
      '"ticketId" must be a 15 or 18 character record id',
    );
  });
});
