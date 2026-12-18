import type { ObjectSchema } from "joi";
import { describe, expect, it } from "vitest";
import {
  getAfPaymentBankAccountDetailsSchema,
  getAfPaymentFilterOptionsSchema,
  getAfPaymentHistorySchema,
  getAfPaymentListSchema,
  getAfPaymentStockpilingDetailsSchema,
  getAfPaymentTicketDetailsSchema,
} from "./af-payment.validation.js";

/** Same options as the validate middleware. */
const check = (schema: ObjectSchema, body: unknown) =>
  schema.validate(body, { abortEarly: false, stripUnknown: true, convert: true });

/** The distinct failing field paths (Joi may report a field twice). */
const errorPaths = (schema: ObjectSchema, body: unknown) => [
  ...new Set((check(schema, body).error?.details ?? []).map((d) => d.path.join("."))),
];

const ID15 = "a0B5g00000AbCdE";
const ID18 = "a0B5g00000AbCdEFGH";

describe("getAfPaymentListSchema", () => {
  it("fills defaults for an empty body", () => {
    expect(check(getAfPaymentListSchema, {})).toEqual({
      value: { page: 1, pageSize: 10, sort: [], team: [], status: [], client: [] },
    });
  });

  it("accepts a full valid body, converts types and drops unknown fields", () => {
    const { error, value } = check(getAfPaymentListSchema, {
      page: "2",
      pageSize: 100,
      sort: [
        { col: "status", dir: "ASC" },
        { col: "createdDate", dir: "Desc" },
      ],
      team: [" Team A "],
      status: "Open",
      client: ["Farmer 1", "Farmer 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: " 2026-12-31 ",
      globalSearch: "  PAF-0001  ",
      unknown: true,
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({
      page: 2,
      pageSize: 100,
      sort: [
        { col: "status", dir: "asc" },
        { col: "createdDate", dir: "desc" },
      ],
      team: ["Team A"],
      status: ["Open"], // a single string becomes a one-item list
      client: ["Farmer 1", "Farmer 2"],
      createdDateFrom: "2026-01-01",
      createdDateTo: "2026-12-31",
      globalSearch: "PAF-0001",
    });
  });

  it("allows an empty globalSearch", () => {
    expect(check(getAfPaymentListSchema, { globalSearch: "" }).error).toBeUndefined();
  });

  it("accepts the page/pageSize bounds, 100 selected values and 255/200-char limits", () => {
    expect(
      check(getAfPaymentListSchema, {
        page: 1,
        pageSize: 1,
        team: Array(100).fill("T"),
        status: ["s".repeat(255)],
        globalSearch: "a".repeat(200),
      }).error,
    ).toBeUndefined();
  });

  it("accepts every sortable column and up to 5 sort items", () => {
    const sort = ["ticketNumber", "customer", "team", "assignedUser", "status"].map((col) => ({
      col,
      dir: "desc",
    }));
    expect(check(getAfPaymentListSchema, { sort }).error).toBeUndefined();
    expect(
      check(getAfPaymentListSchema, { sort: [{ col: "createdDate", dir: "asc" }] }).error,
    ).toBeUndefined();
  });

  it("accepts a leap day", () => {
    expect(check(getAfPaymentListSchema, { createdDateFrom: "2028-02-29" }).error).toBeUndefined();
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
    ["SQL in a sort column", { sort: [{ col: "status; DROP TABLE x", dir: "asc" }] }, "sort.0.col"],
    ["a sort item without col", { sort: [{ dir: "asc" }] }, "sort.0.col"],
    ["an unknown sort direction", { sort: [{ col: "status", dir: "up" }] }, "sort.0.dir"],
    ["a sort item without dir", { sort: [{ col: "status" }] }, "sort.0.dir"],
    ["a sort that is not a list", { sort: "status" }, "sort"],
    ["101 selected teams", { team: Array(101).fill("T") }, "team"],
    ["a 256-char status", { status: ["s".repeat(256)] }, "status.0"],
    ["a number in client", { client: [5] }, "client.0"],
    ["a 201-char search", { globalSearch: "a".repeat(201) }, "globalSearch"],
    ["a non-string search", { globalSearch: 42 }, "globalSearch"],
    ["a DD-MM-YYYY date", { createdDateFrom: "31-12-2026" }, "createdDateFrom"],
    ["a YYYY/MM/DD date", { createdDateFrom: "2026/12/31" }, "createdDateFrom"],
    ["a date with a time", { createdDateFrom: "2026-01-01T00:00:00Z" }, "createdDateFrom"],
    ["31 February", { createdDateFrom: "2026-02-31" }, "createdDateFrom"],
    ["29 February in a non-leap year", { createdDateTo: "2026-02-29" }, "createdDateTo"],
    ["month 13", { createdDateTo: "2026-13-01" }, "createdDateTo"],
    ["day 00", { createdDateTo: "2026-01-00" }, "createdDateTo"],
    ["year 0000 (Postgres has no year 0)", { createdDateFrom: "0000-01-01" }, "createdDateFrom"],
    ["a non-string date", { createdDateFrom: 20260101 }, "createdDateFrom"],
    ["an empty date", { createdDateTo: "" }, "createdDateTo"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getAfPaymentListSchema, body)).toEqual([field]);
  });

  it("reports every invalid field at once", () => {
    expect(errorPaths(getAfPaymentListSchema, { page: 0, pageSize: 101, status: [1] })).toEqual([
      "page",
      "pageSize",
      "status.0",
    ]);
  });

  it("explains the allowed sort columns and the date format", () => {
    const sortMsg = check(getAfPaymentListSchema, { sort: [{ col: "x", dir: "asc" }] }).error
      ?.details[0]?.message;
    const dateMsg = check(getAfPaymentListSchema, { createdDateFrom: "2026-02-31" }).error
      ?.details[0]?.message;

    expect(sortMsg).toBe(
      '"col" must be one of: ticketNumber, customer, team, assignedUser, status, createdDate',
    );
    expect(dateMsg).toContain("must be a date in YYYY-MM-DD format");
  });
});

describe("getAfPaymentFilterOptionsSchema", () => {
  it("fills defaults for an empty body", () => {
    expect(check(getAfPaymentFilterOptionsSchema, {}).value).toEqual({
      team: [],
      status: [],
      client: [],
    });
  });

  it("has the filters but drops paging and sort fields", () => {
    const { error, value } = check(getAfPaymentFilterOptionsSchema, {
      page: 2,
      pageSize: 5,
      sort: [{ col: "status", dir: "asc" }],
      status: "Open",
      globalSearch: " x ",
    });

    expect(error).toBeUndefined();
    expect(value).toEqual({ team: [], status: ["Open"], client: [], globalSearch: "x" });
  });

  it("validates dates and multi-selects the same way", () => {
    expect(
      errorPaths(getAfPaymentFilterOptionsSchema, {
        createdDateTo: "2026-04-31",
        team: Array(101).fill("T"),
      }),
    ).toEqual(["team", "createdDateTo"]);
  });
});

describe("AF payment detail schemas (ticketId)", () => {
  it.each([
    ["getAfPaymentTicketDetailsSchema", getAfPaymentTicketDetailsSchema],
    ["getAfPaymentBankAccountDetailsSchema", getAfPaymentBankAccountDetailsSchema],
    ["getAfPaymentHistorySchema", getAfPaymentHistorySchema],
    ["getAfPaymentStockpilingDetailsSchema", getAfPaymentStockpilingDetailsSchema],
  ] as const)("%s requires a trimmed 15 or 18 character record id", (_name, schema) => {
    expect(check(schema, { ticketId: ID15 }).error).toBeUndefined();
    expect(check(schema, { ticketId: `  ${ID18}  ` }).value.ticketId).toBe(ID18);

    expect(errorPaths(schema, {})).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "" })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "   " })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: null })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: 123456789012345 })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: ID15.slice(0, 14) })).toEqual(["ticketId"]); // 14
    expect(errorPaths(schema, { ticketId: `${ID15}A` })).toEqual(["ticketId"]); // 16
    expect(errorPaths(schema, { ticketId: `${ID15}AB` })).toEqual(["ticketId"]); // 17
    expect(errorPaths(schema, { ticketId: `${ID18}A` })).toEqual(["ticketId"]); // 19
    expect(errorPaths(schema, { ticketId: "x".repeat(256) })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "a0B5g00000Ab'--" })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "a0B5g0000 AbCdE" })).toEqual(["ticketId"]);
    expect(errorPaths(schema, { ticketId: "a0B5g00000AbCd\0" })).toEqual(["ticketId"]);
  });

  it("explains the record id format", () => {
    expect(
      check(getAfPaymentTicketDetailsSchema, { ticketId: "abc" }).error?.details[0]?.message,
    ).toBe('"ticketId" must be a 15 or 18 character record id');
  });

  it.each([
    ["getAfPaymentTicketDetailsSchema", getAfPaymentTicketDetailsSchema],
    ["getAfPaymentBankAccountDetailsSchema", getAfPaymentBankAccountDetailsSchema],
    ["getAfPaymentHistorySchema", getAfPaymentHistorySchema],
  ] as const)("%s drops unknown fields", (_name, schema) => {
    expect(check(schema, { ticketId: ID15, page: 2, extra: "x" }).value).toEqual({
      ticketId: ID15,
    });
  });
});

describe("getAfPaymentStockpilingDetailsSchema", () => {
  it("defaults page 1 / pageSize 10 and drops unknown fields", () => {
    expect(check(getAfPaymentStockpilingDetailsSchema, { ticketId: ID15, extra: 1 })).toEqual({
      value: { ticketId: ID15, page: 1, pageSize: 10 },
    });
  });

  it("converts numeric strings and accepts the bounds", () => {
    expect(
      check(getAfPaymentStockpilingDetailsSchema, { ticketId: ID15, page: "3", pageSize: "100" })
        .value,
    ).toEqual({ ticketId: ID15, page: 3, pageSize: 100 });
    expect(
      check(getAfPaymentStockpilingDetailsSchema, { ticketId: ID15, page: 1, pageSize: 1 }).error,
    ).toBeUndefined();
  });

  it.each([
    ["page 0", { page: 0 }, "page"],
    ["a negative page", { page: -2 }, "page"],
    ["a decimal page", { page: 1.5 }, "page"],
    ["a text page", { page: "first" }, "page"],
    ["pageSize 0", { pageSize: 0 }, "pageSize"],
    ["pageSize 101", { pageSize: 101 }, "pageSize"],
    ["a decimal pageSize", { pageSize: 9.9 }, "pageSize"],
    ["a text pageSize", { pageSize: "ten" }, "pageSize"],
  ])("rejects %s", (_label, body, field) => {
    expect(errorPaths(getAfPaymentStockpilingDetailsSchema, { ticketId: ID15, ...body })).toEqual([
      field,
    ]);
  });

  it("reports ticketId, page and pageSize together", () => {
    expect(errorPaths(getAfPaymentStockpilingDetailsSchema, { page: 0, pageSize: 101 })).toEqual([
      "ticketId",
      "page",
      "pageSize",
    ]);
  });
});
