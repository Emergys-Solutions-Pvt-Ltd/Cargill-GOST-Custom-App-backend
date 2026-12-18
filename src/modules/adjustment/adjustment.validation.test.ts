import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import {
  getAdjustmentFilterOptionsSchema,
  getAdjustmentListSchema,
  getBankAccountDetailsSchema,
  getCountryDetailsSchema,
  getHistorySchema,
  getTicketDetailsSchema,
} from "./adjustment.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

const ID15 = "a0B5g00000XyZ12";
const ID18 = "a0B5g00000XyZ12AAA";

describe("getAdjustmentListSchema", () => {
  it("fills defaults for an empty body", () => {
    expect(check(getAdjustmentListSchema, {}).value).toEqual({
      page: 1,
      pageSize: 10,
      sort: [],
      team: [],
      status: [],
      client: [],
      adjustmentConcept: [],
    });
  });

  it("accepts a full valid body, converts types and drops unknown fields", () => {
    const { error, value } = check(getAdjustmentListSchema, {
      page: "2",
      pageSize: 100,
      sort: [{ col: "status", dir: "DESC" }],
      team: [" Team A "],
      status: "Open",
      client: ["AB1", "AB2"],
      adjustmentConcept: "Debit Note",
      createdDateFrom: "2026-01-01",
      createdDateTo: " 2026-12-31 ",
      globalSearch: "  RAL-000001  ",
      unknown: true,
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      pageSize: 100,
      sort: [{ col: "status", dir: "desc" }],
      team: ["Team A"],
      status: ["Open"], // a single string becomes a one-item list
      client: ["AB1", "AB2"],
      adjustmentConcept: ["Debit Note"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "RAL-000001",
    });
  });

  it("allows an empty globalSearch and an empty multi-select list", () => {
    expect(check(getAdjustmentListSchema, { globalSearch: "", team: [] }).error).toBeUndefined();
  });

  it("accepts page/pageSize bounds 1 and 100, 100 selected values and 255-char values", () => {
    const { error } = check(getAdjustmentListSchema, {
      page: 1,
      pageSize: 1,
      team: Array(100).fill("T"),
      status: ["s".repeat(255)],
      globalSearch: "a".repeat(200),
    });
    expect(error).toBeUndefined();
    expect(check(getAdjustmentListSchema, { pageSize: 100 }).error).toBeUndefined();
  });

  it("accepts every sortable column", () => {
    const cols = [
      "ticketNumber",
      "customer",
      "stockpiling",
      "action",
      "adjustmentConcept",
      "team",
      "assignedUser",
      "status",
      "createdDate",
    ];
    for (const col of cols) {
      expect(check(getAdjustmentListSchema, { sort: [{ col, dir: "asc" }] }).error).toBeUndefined();
    }
  });

  it("accepts up to 5 sort items and lowercases the direction", () => {
    const sort = ["ticketNumber", "customer", "team", "assignedUser", "status"].map((col) => ({
      col,
      dir: "Asc",
    }));
    const { error, value } = check(getAdjustmentListSchema, { sort });

    expect(error).toBeUndefined();
    expect(value.sort.every((s: { dir: string }) => s.dir === "asc")).toBe(true);
  });

  it("accepts a leap day and trims a padded date", () => {
    const { error, value } = check(getAdjustmentListSchema, {
      createdDateFrom: "2028-02-29",
      createdDateTo: " 2028-03-01 ",
    });
    expect(error).toBeUndefined();
    expect(value.createdDateTo).toBe("2028-03-01");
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
    ["SQL in a sort column", { sort: [{ col: "status; DROP TABLE x", dir: "asc" }] }, "sort.0.col"],
    ["a wrong-case sort column", { sort: [{ col: "Status", dir: "asc" }] }, "sort.0.col"],
    ["a filter-only column as sort", { sort: [{ col: "client", dir: "asc" }] }, "sort.0.col"],
    ["a sort item without col", { sort: [{ dir: "asc" }] }, "sort.0.col"],
    ["an unknown sort direction", { sort: [{ col: "status", dir: "up" }] }, "sort.0.dir"],
    ["a sort item without dir", { sort: [{ col: "status" }] }, "sort.0.dir"],
    ["a sort that is not a list", { sort: "status" }, "sort"],
    ["101 selected teams", { team: Array(101).fill("T") }, "team"],
    ["a 256-char status", { status: ["s".repeat(256)] }, "status.0"],
    ["a number in client", { client: [5] }, "client.0"],
    ["an object in adjustmentConcept", { adjustmentConcept: [{ a: 1 }] }, "adjustmentConcept.0"],
    ["a null multi-select", { team: null }, "team"],
    ["a 201-char search", { globalSearch: "a".repeat(201) }, "globalSearch"],
    ["a non-string search", { globalSearch: 42 }, "globalSearch"],
    ["a DD-MM-YYYY date", { createdDateFrom: "31-12-2026" }, "createdDateFrom"],
    ["a YYYY/MM/DD date", { createdDateFrom: "2026/12/31" }, "createdDateFrom"],
    ["a one-digit month", { createdDateFrom: "2026-1-01" }, "createdDateFrom"],
    ["a date with a time", { createdDateFrom: "2026-01-01T00:00:00Z" }, "createdDateFrom"],
    ["31 February", { createdDateFrom: "2026-02-31" }, "createdDateFrom"],
    ["31 April", { createdDateTo: "2026-04-31" }, "createdDateTo"],
    ["29 February in a non-leap year", { createdDateTo: "2026-02-29" }, "createdDateTo"],
    ["month 13", { createdDateTo: "2026-13-01" }, "createdDateTo"],
    ["month 00", { createdDateTo: "2026-00-10" }, "createdDateTo"],
    ["day 00", { createdDateTo: "2026-01-00" }, "createdDateTo"],
    ["year 0000 (Postgres has no year 0)", { createdDateFrom: "0000-01-01" }, "createdDateFrom"],
    ["an empty date", { createdDateFrom: "" }, "createdDateFrom"],
    ["a text date", { createdDateTo: "yesterday" }, "createdDateTo"],
    ["a non-string date", { createdDateFrom: 20260101 }, "createdDateFrom"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getAdjustmentListSchema, body)).toEqual([field]);
  });

  it("reports every invalid field at once", () => {
    expect(errorPaths(getAdjustmentListSchema, { page: 0, pageSize: 101, team: [1] })).toEqual([
      "page",
      "pageSize",
      "team.0",
    ]);
  });

  it("explains the allowed sort columns and the date format", () => {
    const sortMsg = check(getAdjustmentListSchema, { sort: [{ col: "x", dir: "asc" }] }).error
      ?.details[0]?.message;
    const dateMsg = check(getAdjustmentListSchema, { createdDateFrom: "2026-02-31" }).error
      ?.details[0]?.message;

    expect(sortMsg).toBe(
      '"col" must be one of: ticketNumber, customer, stockpiling, action, adjustmentConcept, team, assignedUser, status, createdDate',
    );
    expect(dateMsg).toBe('"createdDateFrom" must be a date in YYYY-MM-DD format');
  });
});

describe("getAdjustmentFilterOptionsSchema", () => {
  it("has the filters but drops paging and sort fields", () => {
    const { error, value } = check(getAdjustmentFilterOptionsSchema, {
      page: 2,
      pageSize: 5,
      sort: [{ col: "status", dir: "asc" }],
      status: "Open",
      globalSearch: " zebra42 ",
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      team: [],
      status: ["Open"],
      client: [],
      adjustmentConcept: [],
      globalSearch: "zebra42",
    });
  });

  it("validates dates and multi-selects the same way", () => {
    expect(
      errorPaths(getAdjustmentFilterOptionsSchema, {
        createdDateTo: "2026-04-31",
        client: Array(101).fill("C"),
      }),
    ).toEqual(["client", "createdDateTo"]);
  });
});

describe("Adjustment detail schemas", () => {
  it.each([
    ["getTicketDetailsSchema", getTicketDetailsSchema],
    ["getCountryDetailsSchema", getCountryDetailsSchema],
    ["getBankAccountDetailsSchema", getBankAccountDetailsSchema],
    ["getHistorySchema", getHistorySchema],
  ] as const)("%s requires a trimmed 15 or 18 character record id", (_name, schema) => {
    expect(check(schema, { ticketId: `  ${ID18}  ` }).value.ticketId).toBe(ID18);
    expect(errorPaths(schema, { ticketId: ID15 })).toEqual([]);
    expect(errorPaths(schema, { ticketId: ID18 })).toEqual([]);

    for (const bad of [
      undefined,
      "",
      "   ",
      null,
      123456789012345, // a number is not converted to a string
      "a0B5g00000XyZ1", // 14 chars
      "a0B5g00000XyZ12A", // 16 chars
      "a0B5g00000XyZ12AA", // 17 chars
      "a0B5g00000XyZ12AAAA", // 19 chars
      "a0B5g00000XyZ1-", // punctuation
      "a0B5g0000'; DROP", // SQL-looking, 16 chars
      "a0B5g00000XyZ\u000012", // NUL character
      "x".repeat(256),
    ]) {
      expect(errorPaths(schema, { ticketId: bad })).toEqual(["ticketId"]);
    }
  });

  it("explains the record id format", () => {
    expect(check(getTicketDetailsSchema, { ticketId: "abc" }).error?.details[0]?.message).toBe(
      '"ticketId" must be a 15 or 18 character record id',
    );
  });

  it("drops unknown fields", () => {
    expect(check(getHistorySchema, { ticketId: ID15, page: 2, extra: "x" }).value).toEqual({
      ticketId: ID15,
    });
  });

  it("getCountryDetailsSchema defaults page 1 / pageSize 10", () => {
    expect(check(getCountryDetailsSchema, { ticketId: ID15 }).value).toEqual({
      ticketId: ID15,
      page: 1,
      pageSize: 10,
    });
  });

  it("getCountryDetailsSchema converts numeric strings and accepts the bounds", () => {
    const { error, value } = check(getCountryDetailsSchema, {
      ticketId: ID15,
      page: "3",
      pageSize: "100",
    });
    expect(error).toBeUndefined();
    expect(value).toEqual({ ticketId: ID15, page: 3, pageSize: 100 });
    expect(errorPaths(getCountryDetailsSchema, { ticketId: ID15, page: 1, pageSize: 1 })).toEqual(
      [],
    );
  });

  it.each([
    ["page 0", { page: 0 }, ["page"]],
    ["a negative page", { page: -2 }, ["page"]],
    ["a decimal page", { page: 1.5 }, ["page"]],
    ["a text page", { page: "abc" }, ["page"]],
    ["pageSize 0", { pageSize: 0 }, ["pageSize"]],
    ["pageSize 101", { pageSize: 101 }, ["pageSize"]],
    ["a decimal pageSize", { pageSize: 9.9 }, ["pageSize"]],
    ["both out of range", { page: 0, pageSize: 101 }, ["page", "pageSize"]],
  ])("getCountryDetailsSchema rejects %s", (_label, body, fields) => {
    expect(errorPaths(getCountryDetailsSchema, { ticketId: ID15, ...body })).toEqual(fields);
  });
});
